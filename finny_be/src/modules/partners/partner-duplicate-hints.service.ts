import {
  EPartnerKind,
  IPartnerDuplicateSuggestion,
  IPartnerSaveMergeSuggestion,
  PARTNER_DUPLICATE_SUGGESTIONS_MAX,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { FindPartnerDuplicatesDto } from './dto/find-partner-duplicates.dto';
import {
  findDuplicateSuggestions,
  IDuplicateProbe,
  PARTNER_MATCH_SELECT,
  PartnerNameIndex,
  saveCreatedDespiteHint,
} from './partner-duplicates';
import { SuggestionReader } from './partner-import.view';
import { findSharedSignals } from './partner-match.rules';
import { isAccountant } from './partner-roles';
import { LIVE_PARTNER } from './partner-scope';

const toProbe = ({
  name,
  kind,
  taxCode,
  identityNo,
  phone,
  email,
}: FindPartnerDuplicatesDto): IDuplicateProbe => ({
  name,
  taxCode: taxCode ?? null,
  // Table 4.2 field 16: an organization's ID number is not kept, so it matches nothing.
  identityNo: kind === EPartnerKind.Individual ? (identityNo ?? null) : null,
  bankAccountNo: null,
  phone: phone ?? null,
  email: email ?? null,
});

/** The dialog's pairs, read with the code that names the other partner of a suggestion. */
const PAIRED_SELECT = {
  ...PARTNER_MATCH_SELECT,
  code: true,
} as const satisfies Prisma.PartnerSelect;

/** QT-21, QT-22 on the "Thêm đối tác" form: the suggestions and "Không phải, thêm đối tác mới". */
@Injectable()
export class PartnerDuplicateHintsService {
  constructor(private readonly prisma: PrismaService) {}

  /** QT-21 d, e: the partners the form's partner may be, strongest first, numbers masked. */
  async find(input: FindPartnerDuplicatesDto): Promise<IPartnerDuplicateSuggestion[]> {
    const names = await PartnerNameIndex.load(this.prisma);
    const found = await findDuplicateSuggestions(this.prisma, toProbe(input), names);
    const shown = found.slice(0, PARTNER_DUPLICATE_SUGGESTIONS_MAX);
    return (await SuggestionReader.loadFor(this.prisma, [shown])).show(shown);
  }

  /**
   * QT-22 e, f, in the transaction that created `partnerId`. A partner merged since the dialog
   * showed it stands for the partner kept (QT-21 f). A pair that no longer shares a signal, or a
   * partner deleted meanwhile, leaves nothing to decide. Returns the suggestions left waiting.
   */
  async saveNotDuplicateOf(
    tx: Prisma.TransactionClient,
    partnerId: string,
    notDuplicateOfIds: readonly string[],
    actor: IAuthUser,
  ): Promise<IPartnerSaveMergeSuggestion[]> {
    if (notDuplicateOfIds.length === 0) {
      return [];
    }
    const created = await tx.partner.findUniqueOrThrow({
      where: { id: partnerId },
      select: PARTNER_MATCH_SELECT,
    });
    const named = await tx.partner.findMany({
      where: { id: { in: [...notDuplicateOfIds] }, ...LIVE_PARTNER },
      select: PAIRED_SELECT,
    });
    const keptIds = named.flatMap(({ mergedIntoId }) => (mergedIntoId ? [mergedIntoId] : []));
    const kept = await tx.partner.findMany({
      where: { id: { in: keptIds } },
      select: PAIRED_SELECT,
    });
    const byId = new Map([...named, ...kept].map((partner) => [partner.id, partner]));
    const pairs = new Map<string, ReturnType<typeof findSharedSignals>>();
    for (const { id, mergedIntoId } of named) {
      const other = byId.get(mergedIntoId ?? id);
      if (!other || other.id === partnerId || pairs.has(other.id)) {
        continue;
      }
      const signals = findSharedSignals(created, other);
      if (signals.length > 0) {
        pairs.set(other.id, signals);
      }
    }
    const waiting = await saveCreatedDespiteHint(
      tx,
      partnerId,
      [...pairs].map(([otherId, signals]) => ({ partnerId: otherId, signals })),
      { id: actor.id, isAccountant: await isAccountant(tx, actor) },
    );
    return waiting.flatMap(({ id, partnerId: otherId }) => {
      const other = byId.get(otherId);
      return other ? [{ id, other: { id: other.id, code: other.code, name: other.name } }] : [];
    });
  }
}
