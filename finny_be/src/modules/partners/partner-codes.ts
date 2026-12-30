import { EPartnerCodeChangeStatus, formatPartnerAutoCode } from '@finny/shared';
import { Prisma } from '@prisma/client';

/**
 * The partner and those merged into it: their codes, present and old, are its own to take (QT-01,
 * UC 4.10 3a). A merged partner always points at the partner that kept it, never at a merged one.
 */
const findOwnIds = async (db: Prisma.TransactionClient, partnerId: string): Promise<string[]> => {
  const merged = await db.partner.findMany({
    where: { mergedIntoId: partnerId },
    select: { id: true },
  });
  return [partnerId, ...merged.map(({ id }) => id)];
};

/**
 * QT-01: of `codes`, those taken. A code is taken when another partner carries it, a merged or a
 * deleted one included, or has it as an old code: from before a code change, or of an Excel row it
 * was chosen for (QT-22 b). `partnerId`: the partner that asks for the code, whose own ones
 * (`findOwnIds`) are free to it.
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
  const anotherPartner =
    partnerId === null ? undefined : { notIn: await findOwnIds(db, partnerId) };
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
 * `partners.code`, which only leaves out the merged ones: theirs never change.
 */
export const isPartnerCodeTaken = async (
  db: Prisma.TransactionClient,
  code: string,
  partnerId: string | null = null,
): Promise<boolean> => (await findTakenPartnerCodes(db, [code], partnerId)).has(code);

/** The last code of 5 digits, DT99999. */
const LAST_OF_FIVE_DIGITS = 99_999;

/**
 * QT-02 c: the code a partner saved without one is given: one more than the largest `DT` code of
 * 5 digits there ever was, carried by a partner or an old code of one. The code of an Excel row
 * taken off again (UC 4.3 step 7) still counts: it is free for the partner it was meant for, by hand
 * or by a row, so the next partner saved without a code does not get it. After DT99999 the codes of
 * 6 digits go on in the same way (QT-02 g); until then one of them, typed or brought over from MISA,
 * does not move the sequence. Read in the transaction that writes the partner; nothing is reserved
 * (QT-02 b), so a partner saved at the same moment can be given the same code, and the unique index
 * on `partners.code` turns the second one away.
 */
export const nextPartnerAutoCode = async (tx: Prisma.TransactionClient): Promise<string> => {
  const rows = await tx.$queryRaw<{ ofFive: number | null; ofSix: number | null }[]>`
    SELECT
      max("number") FILTER (WHERE "number" <= ${LAST_OF_FIVE_DIGITS}::int) AS "ofFive",
      max("number") FILTER (WHERE "number" > ${LAST_OF_FIVE_DIGITS}::int) AS "ofSix"
    FROM (
      SELECT substring("code" FROM '^DT([0-9]{5}|[1-9][0-9]{5})$')::int AS "number"
      FROM (
        SELECT "code" FROM "partners"
        UNION ALL
        SELECT "oldCode" FROM "partner_code_changes" WHERE "status" = 'APPROVED'
        UNION ALL
        SELECT "code" FROM "partner_imported_codes"
      ) AS "codes"
    ) AS "numbers"`;
  const { ofFive, ofSix } = rows[0] ?? { ofFive: null, ofSix: null };
  const largest = ofFive === LAST_OF_FIVE_DIGITS ? (ofSix ?? ofFive) : (ofFive ?? 0);
  return formatPartnerAutoCode(largest + 1);
};
