import {
  areCloseMatchNames,
  EPartnerDuplicateSignal,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  IPartnerSaveMergeSuggestion,
  toPartnerMatchName,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { toEmailKey, toPhoneKey } from './partner-match.rules';
import { MATCHED_PARTNER } from './partner-scope';

/** What QT-21 compares of a partner being typed in: on the form, or in a row of an import. */
export interface IDuplicateProbe {
  name: string;
  taxCode: string | null;
  identityNo: string | null;
  bankAccountNo: string | null;
  phone: string | null;
  email: string | null;
}

/**
 * A suggestion as a row keeps it: the partner to show, the signals strongest first, and the merged
 * partner matched when the one to show is the partner it was merged into (QT-21 f).
 */
export interface IStoredSuggestion {
  partnerId: string;
  signals: EPartnerDuplicateSignal[];
  matchedMergedId: string | null;
}

/** What `findSharedSignals` reads of a partner, and whether it was merged since. */
export const PARTNER_MATCH_SELECT = {
  id: true,
  mergedIntoId: true,
  name: true,
  aliases: { select: { name: true } },
  taxCode: true,
  identityNo: true,
  otherIdentityNos: true,
  internalCompanyId: true,
  phone: true,
  email: true,
  bankAccounts: { select: { accountNo: true } },
} as const satisfies Prisma.PartnerSelect;

const SIGNAL_ORDER: readonly EPartnerDuplicateSignal[] = Object.values(EPartnerDuplicateSignal);

const strength = (signal: EPartnerDuplicateSignal | undefined): number =>
  signal === undefined ? SIGNAL_ORDER.length : SIGNAL_ORDER.indexOf(signal);

/**
 * The names of the directory as match names (QT-21 c): the main name and the aliases of every
 * partner, merged ones included. Indexed by word, so a name is compared with the names sharing a
 * word only. Built once for a run over many names, an import, and told of the partners it adds;
 * a partner another person adds meanwhile is matched by its strong signals only.
 */
export class PartnerNameIndex {
  private readonly partnersByName = new Map<string, Set<string>>();
  private readonly namesByWord = new Map<string, Set<string>>();

  static async load(db: Prisma.TransactionClient): Promise<PartnerNameIndex> {
    const index = new PartnerNameIndex();
    const partners = await db.partner.findMany({
      where: MATCHED_PARTNER,
      select: { id: true, name: true },
    });
    const aliases = await db.partnerAlias.findMany({ select: { partnerId: true, name: true } });
    partners.forEach(({ id, name }) => index.add(id, name));
    aliases.forEach(({ partnerId, name }) => index.add(partnerId, name));
    return index;
  }

  add(partnerId: string, name: string): void {
    const matchName = toPartnerMatchName(name);
    if (matchName === '') {
      return;
    }
    const partners = this.partnersByName.get(matchName) ?? new Set<string>();
    this.partnersByName.set(matchName, partners.add(partnerId));
    for (const word of matchName.split(' ')) {
      const names = this.namesByWord.get(word) ?? new Set<string>();
      this.namesByWord.set(word, names.add(matchName));
    }
  }

  /** The partners with the same match name (signal 4), and those with a close one (5). */
  match(name: string): { same: Set<string>; similar: Set<string> } {
    const matchName = toPartnerMatchName(name);
    const same = new Set<string>();
    const similar = new Set<string>();
    const candidates = new Set<string>();
    for (const word of matchName === '' ? [] : matchName.split(' ')) {
      this.namesByWord.get(word)?.forEach((other) => candidates.add(other));
    }
    for (const other of candidates) {
      const partners = this.partnersByName.get(other) ?? new Set<string>();
      if (other === matchName) {
        partners.forEach((id) => same.add(id));
      } else if (areCloseMatchNames(matchName, other)) {
        partners.forEach((id) => similar.add(id));
      }
    }
    return { same, similar };
  }
}

/** The partners sharing each strong signal and the phone and email (QT-21 b), read in `tx`. */
const findBySignal = async (
  tx: Prisma.TransactionClient,
  probe: IDuplicateProbe,
): Promise<[EPartnerDuplicateSignal, string[]][]> => {
  const found: [EPartnerDuplicateSignal, string[]][] = [];
  const ids = (rows: readonly { id: string }[]): string[] => rows.map(({ id }) => id);
  if (probe.taxCode) {
    const rows = await tx.partner.findMany({
      where: { taxCode: probe.taxCode },
      select: { id: true },
    });
    found.push([EPartnerDuplicateSignal.TaxCode, ids(rows)]);
  }
  if (probe.identityNo) {
    const rows = await tx.partner.findMany({
      // QT-13.3 f: a number taken from a partner merged counts like the partner's own.
      where: {
        OR: [{ identityNo: probe.identityNo }, { otherIdentityNos: { has: probe.identityNo } }],
      },
      select: { id: true },
    });
    found.push([EPartnerDuplicateSignal.IdentityNo, ids(rows)]);
  }
  if (probe.bankAccountNo) {
    const rows = await tx.partnerBankAccount.findMany({
      where: { accountNo: probe.bankAccountNo },
      select: { partnerId: true },
    });
    found.push([EPartnerDuplicateSignal.BankAccount, rows.map(({ partnerId }) => partnerId)]);
  }
  const phone = probe.phone === null ? '' : toPhoneKey(probe.phone);
  if (phone !== '') {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "partners"
      WHERE regexp_replace("phone", '[[:space:].-]', '', 'g') = ${phone}`;
    found.push([EPartnerDuplicateSignal.Phone, ids(rows)]);
  }
  const email = probe.email === null ? '' : toEmailKey(probe.email);
  if (email !== '') {
    const rows = await tx.partner.findMany({
      where: { email: { equals: email, mode: Prisma.QueryMode.insensitive } },
      select: { id: true },
    });
    found.push([EPartnerDuplicateSignal.Email, ids(rows)]);
  }
  return found;
};

/**
 * QT-21: the partners the probe may duplicate. A merged partner is shown as the partner it was
 * merged into (f), which is never a merged one itself. Strongest signal first, then the most
 * signals, then by code in any case (e). The names are matched in `names`, the rest read in `tx`.
 */
export const findDuplicateSuggestions = async (
  tx: Prisma.TransactionClient,
  probe: IDuplicateProbe,
  names: PartnerNameIndex,
): Promise<IStoredSuggestion[]> => {
  const signalsByPartner = new Map<string, Set<EPartnerDuplicateSignal>>();
  const note = (signal: EPartnerDuplicateSignal, ids: Iterable<string>): void => {
    for (const id of ids) {
      signalsByPartner.set(id, (signalsByPartner.get(id) ?? new Set()).add(signal));
    }
  };
  for (const [signal, ids] of await findBySignal(tx, probe)) {
    note(signal, ids);
  }
  const { same, similar } = names.match(probe.name);
  note(EPartnerDuplicateSignal.SameName, same);
  note(
    EPartnerDuplicateSignal.SimilarName,
    [...similar].filter((id) => !same.has(id)),
  );
  if (signalsByPartner.size === 0) {
    return [];
  }

  // A deleted partner is no duplicate: a partner like it is suggested again (UC 4.8 step 4). Nor is
  // "Khách lẻ" (QT-37 e).
  const matched = await tx.partner.findMany({
    where: { id: { in: [...signalsByPartner.keys()] }, ...MATCHED_PARTNER },
    select: { id: true, mergedIntoId: true },
    orderBy: { code: 'asc' },
  });
  const shown = new Map<string, IStoredSuggestion>();
  for (const { id, mergedIntoId } of matched) {
    const partnerId = mergedIntoId ?? id;
    const suggestion = shown.get(partnerId) ?? { partnerId, signals: [], matchedMergedId: null };
    const signals = new Set([...suggestion.signals, ...(signalsByPartner.get(id) ?? [])]);
    suggestion.signals = [...signals].sort((first, second) => strength(first) - strength(second));
    // Of two partners merged into it, the first by code, whichever the database reads first.
    suggestion.matchedMergedId ??= mergedIntoId === null ? null : id;
    shown.set(partnerId, suggestion);
  }
  const shownPartners = await tx.partner.findMany({
    where: { id: { in: [...shown.keys()] } },
    select: { id: true, code: true },
  });
  const codes = new Map(shownPartners.map(({ id, code }) => [id, code]));
  const codeOf = ({ partnerId }: IStoredSuggestion): string => codes.get(partnerId) ?? '';
  // QT-21 e: codes in the order Excel sorts them, in any case: DT00002 before KH-01.
  return [...shown.values()].sort(
    (first, second) =>
      strength(first.signals[0]) - strength(second.signals[0]) ||
      second.signals.length - first.signals.length ||
      codeOf(first).localeCompare(codeOf(second), 'en', { sensitivity: 'base' }),
  );
};

/**
 * The suggestions `createdById` left for an accountant by adding `partnerId` beside suggestions
 * (QT-22 f), in the order of the codes: whatever an accountant decided of them since, so that a
 * choice sent again is answered as it was. An accountant leaves none: theirs are rejected by
 * themselves (e).
 */
export const findCreatedDespiteHint = async (
  tx: Prisma.TransactionClient,
  partnerId: string,
  createdById: string,
): Promise<IPartnerSaveMergeSuggestion[]> => {
  const left = await tx.partnerMergeSuggestion.findMany({
    where: {
      firstPartnerId: partnerId,
      origin: EPartnerMergeSuggestionOrigin.CreatedDespiteHint,
      createdById,
      OR: [{ decidedById: null }, { decidedById: { not: createdById } }],
    },
    orderBy: { secondPartner: { code: 'asc' } },
    select: { id: true, secondPartner: { select: { id: true, code: true, name: true } } },
  });
  return left.map(({ id, secondPartner }) => ({ id, other: secondPartner }));
};

/**
 * "Không phải, thêm đối tác mới" beside suggestions, written in the transaction that created
 * `partnerId`. An accountant's choice remembers each pair (QT-22 e): its suggestion is rejected by
 * them at once, without a reason. Anyone else's leaves a suggestion waiting for each pair (f):
 * those are returned.
 */
export const saveCreatedDespiteHint = async (
  tx: Prisma.TransactionClient,
  partnerId: string,
  suggestions: readonly Pick<IStoredSuggestion, 'partnerId' | 'signals'>[],
  actor: { id: string; isAccountant: boolean },
): Promise<IPartnerSaveMergeSuggestion[]> => {
  if (suggestions.length === 0) {
    return [];
  }
  const remembered = actor.isAccountant
    ? {
        status: EPartnerMergeSuggestionStatus.Rejected,
        decidedById: actor.id,
        decidedAt: new Date(),
      }
    : {};
  await tx.partnerMergeSuggestion.createMany({
    data: suggestions.map(({ partnerId: suggestedId, signals }) => ({
      firstPartnerId: partnerId,
      secondPartnerId: suggestedId,
      signals,
      origin: EPartnerMergeSuggestionOrigin.CreatedDespiteHint,
      createdById: actor.id,
      ...remembered,
    })),
  });
  return findCreatedDespiteHint(tx, partnerId, actor.id);
};
