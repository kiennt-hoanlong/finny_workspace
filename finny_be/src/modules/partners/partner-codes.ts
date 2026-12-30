import { EPartnerCodeChangeStatus, EPartnerStatus, formatPartnerAutoCode } from '@finny/shared';
import { Prisma } from '@prisma/client';

/**
 * QT-01: of `codes`, those taken. A code is taken when another partner carries it, a merged or a
 * deleted one included, or has it as an old code: from before a code change, or of an Excel row it
 * was chosen for (QT-22 b). The own old codes of `partnerId` stay its own (UC 4.10 3a).
 *
 * The three are read in the order a code can move from one to the next, so that one moved in
 * between is found either way: the code of a row, once taken off its partner, may be given to a new
 * one, and approving a code change makes an old code of the one carried.
 */
export const findTakenPartnerCodes = async (
  db: Prisma.TransactionClient,
  codes: string[],
  partnerId: string | null = null,
): Promise<Set<string>> => {
  // Prisma leaves out a condition whose value is `undefined`.
  const anotherPartner = partnerId === null ? undefined : { not: partnerId };
  const keptOfRows = await db.partnerImportedCode.findMany({
    where: { code: { in: codes }, removedAt: null, partnerId: anotherPartner },
    select: { code: true },
  });
  const carried = await db.partner.findMany({
    where: { code: { in: codes }, id: anotherPartner },
    select: { code: true },
  });
  const carriedBefore = await db.partnerCodeChange.findMany({
    where: {
      oldCode: { in: codes },
      status: EPartnerCodeChangeStatus.Approved,
      partnerId: anotherPartner,
    },
    select: { oldCode: true },
  });
  return new Set([
    ...keptOfRows.map(({ code }) => code),
    ...carried.map(({ code }) => code),
    ...carriedBefore.map(({ oldCode }) => oldCode),
  ]);
};

/**
 * Whether one code is taken, as `findTakenPartnerCodes` finds it. What writes a code reads this in
 * its own transaction; two partners taking one new code at once are settled by the unique index on
 * `partners.code`.
 */
export const isPartnerCodeTaken = async (
  db: Prisma.TransactionClient,
  code: string,
  partnerId: string | null = null,
): Promise<boolean> => (await findTakenPartnerCodes(db, [code], partnerId)).has(code);

const CODE_OWNER_SELECT = {
  id: true,
  code: true,
  status: true,
  deletedAt: true,
  mergedInto: { select: { id: true, code: true, status: true, deletedAt: true } },
} as const satisfies Prisma.PartnerSelect;

type TCodeOwner = Prisma.PartnerGetPayload<{ select: typeof CODE_OWNER_SELECT }>;

/** A partner a new line may name, under the code it carries now. */
export interface IPartnerInUse {
  id: string;
  code: string;
}

/** The partner itself, or the one kept when it was merged; `null` when that one is not in use. */
const toPartnerInUse = ({ mergedInto, ...partner }: TCodeOwner): IPartnerInUse | null => {
  const { id, code, status, deletedAt } = mergedInto ?? partner;
  return status === EPartnerStatus.Active && deletedAt === null ? { id, code } : null;
};

/**
 * The partners in use that `codes` lead to, by the code asked: one a partner carries, or an old one
 * of it (QT-01), of a merged partner too (FIN-13 UC 4.17 2o). Read in the order of
 * `findTakenPartnerCodes`, for the reason given there.
 */
export const findPartnersInUseByCode = async (
  db: Prisma.TransactionClient,
  codes: readonly string[],
): Promise<Map<string, IPartnerInUse>> => {
  const asked = { in: [...codes] };
  const keptOfRows = await db.partnerImportedCode.findMany({
    where: { code: asked, removedAt: null },
    select: { code: true, partner: { select: CODE_OWNER_SELECT } },
  });
  const carried = await db.partner.findMany({ where: { code: asked }, select: CODE_OWNER_SELECT });
  const carriedBefore = await db.partnerCodeChange.findMany({
    where: { oldCode: asked, status: EPartnerCodeChangeStatus.Approved },
    select: { oldCode: true, partner: { select: CODE_OWNER_SELECT } },
  });
  // Whoever carries a code now goes last, and stands.
  const ownerOf = new Map([
    ...keptOfRows.map(({ code, partner }) => [code, partner] as const),
    ...carriedBefore.map(({ oldCode, partner }) => [oldCode, partner] as const),
    ...carried.map((partner) => [partner.code, partner] as const),
  ]);
  const found = new Map<string, IPartnerInUse>();
  for (const [code, owner] of ownerOf) {
    const partner = toPartnerInUse(owner);
    if (partner !== null) found.set(code, partner);
  }
  return found;
};

/**
 * QT-02 c: the code a partner saved without one is given: one more than the largest `DT` code of
 * 5 digits there ever was, carried by a partner or an old code of one. The code of an Excel row
 * taken off again (UC 4.3 step 7) still counts: it is free for the partner it was meant for, by hand
 * or by a row, so the next partner saved without a code does not get it. Read in the transaction
 * that writes the partner; nothing is reserved (QT-02 b), so a partner saved at the same moment can
 * be given the same code, and the unique index on `partners.code` turns the second one away.
 */
export const nextPartnerAutoCode = async (tx: Prisma.TransactionClient): Promise<string> => {
  const rows = await tx.$queryRaw<{ largest: number | null }[]>`
    SELECT max(substring("code" FROM 3)::int) AS "largest"
    FROM (
      SELECT "code" FROM "partners" WHERE "code" ~ '^DT[0-9]{5}$'
      UNION ALL
      SELECT "oldCode" FROM "partner_code_changes"
      WHERE "status" = 'APPROVED' AND "oldCode" ~ '^DT[0-9]{5}$'
      UNION ALL
      SELECT "code" FROM "partner_imported_codes" WHERE "code" ~ '^DT[0-9]{5}$'
    ) AS "codes"`;
  return formatPartnerAutoCode((rows[0]?.largest ?? 0) + 1);
};
