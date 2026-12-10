import { EPartnerDuplicateSignal } from '@finny/shared';
import { PartnerNameIndex } from './partner-duplicates';
import {
  findSharedSignals,
  identityNosOf,
  IMatchablePartner,
  toEmailKey,
  toPhoneKey,
} from './partner-match.rules';

/** What the scan reads of a partner. */
export interface IScannedPartner extends IMatchablePartner {
  id: string;
  code: string;
  createdAt: Date;
}

/** Two partners that may be one, as a scan suggests them. */
export interface IDuplicatePair {
  /** The partner created later. */
  first: IScannedPartner;
  second: IScannedPartner;
  /** Strongest first. */
  signals: EPartnerDuplicateSignal[];
}

/** One key for a pair, whichever way round it is written (QT-23 f). */
export const pairKey = (firstId: string, secondId: string): string =>
  firstId < secondId ? `${firstId}/${secondId}` : `${secondId}/${firstId}`;

/** The values two partners of a pair may share, but the names (QT-21 b, QT-06 c). */
const keysOf = (partner: IScannedPartner): string[] => {
  const keys = partner.bankAccounts.map(({ accountNo }) => `account:${accountNo}`);
  if (partner.taxCode !== null) {
    keys.push(`tax:${partner.taxCode}`);
  }
  if (partner.internalCompanyId !== null) {
    keys.push(`company:${partner.internalCompanyId}`);
  }
  for (const identityNo of identityNosOf(partner)) {
    keys.push(`id:${identityNo}`);
  }
  const phone = partner.phone === null ? '' : toPhoneKey(partner.phone);
  if (phone !== '') {
    keys.push(`phone:${phone}`);
  }
  const email = partner.email === null ? '' : toEmailKey(partner.email);
  if (email !== '') {
    keys.push(`email:${email}`);
  }
  return keys;
};

const namesOf = (partner: IScannedPartner): string[] => [
  partner.name,
  ...partner.aliases.map(({ name }) => name),
];

/** The partner created later comes first; a tie goes by code, so a pair is written one way. */
const inOrder = (
  one: IScannedPartner,
  other: IScannedPartner,
): [IScannedPartner, IScannedPartner] => {
  const order = one.createdAt.getTime() - other.createdAt.getTime();
  return order > 0 || (order === 0 && one.code > other.code) ? [one, other] : [other, one];
};

/**
 * QT-23 b: the pairs of `partners` sharing a signal of QT-21, each pair once whichever way round
 * (QT-23 f). With `onlyId`, the pairs of that partner alone. Partners are compared only with the
 * partners sharing a value or a word of a name with them.
 */
export const findDuplicatePairs = (
  partners: readonly IScannedPartner[],
  onlyId?: string,
): IDuplicatePair[] => {
  const byId = new Map(partners.map((partner) => [partner.id, partner]));
  const byKey = new Map<string, string[]>();
  const names = new PartnerNameIndex();
  for (const partner of partners) {
    for (const key of keysOf(partner)) {
      const ids = byKey.get(key) ?? [];
      ids.push(partner.id);
      byKey.set(key, ids);
    }
    namesOf(partner).forEach((name) => names.add(partner.id, name));
  }

  const sources = partners.filter(({ id }) => onlyId === undefined || id === onlyId);
  const seen = new Set<string>();
  const pairs: IDuplicatePair[] = [];
  for (const source of sources) {
    const candidates = new Set<string>();
    keysOf(source).forEach((key) => byKey.get(key)?.forEach((id) => candidates.add(id)));
    for (const name of namesOf(source)) {
      const { same, similar } = names.match(name);
      same.forEach((id) => candidates.add(id));
      similar.forEach((id) => candidates.add(id));
    }
    for (const id of candidates) {
      const other = byId.get(id);
      const key = pairKey(source.id, id);
      if (!other || id === source.id || seen.has(key)) {
        continue;
      }
      seen.add(key);
      const signals = findSharedSignals(source, other);
      if (signals.length > 0) {
        const [first, second] = inOrder(source, other);
        pairs.push({ first, second, signals });
      }
    }
  }
  return pairs;
};
