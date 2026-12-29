import { ILedgerDayRange, ON_BOOK_ENTRY_STATUSES } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';
import { IMisaBalanceChange } from './misa-balance-changes.rules';

export interface IMisaBalanceAsk {
  companyId: string;
  accountIds: readonly string[];
  /** Whole periods. */
  range: ILedgerDayRange;
}

/** Before the periods of a table, and in them. */
export interface IMisaBalanceChanges {
  opening: IMisaBalanceChange[];
  period: IMisaBalanceChange[];
}

/**
 * What the MISA version of the books changes in the balances of these accounts, up to the end of
 * the range: the lines of each entry edited there come in, on the posting date it has there, and
 * those its original has in the books go out. An original since cancelled has none left in the
 * books, and the entry stays in the MISA version as it was edited (UC 4.20).
 */
export const readMisaBalanceChanges = async (
  tx: Prisma.TransactionClient,
  { companyId, accountIds, range }: IMisaBalanceAsk,
): Promise<IMisaBalanceChanges> => {
  const rows = await tx.$queryRaw<(IMisaBalanceChange & { isOpening: boolean })[]>`
    WITH "edited" AS (
      SELECT "journalEntryId", "postingDate", "currencyCode" FROM "misa_version_entries"
      WHERE "companyId" = ${companyId} AND "isEdited"
    ), "changes" AS (
      SELECT 1 AS "sign", m."postingDate", m."currencyCode", x."accountId", x."partnerId",
        x."employeeId", x."debit", x."credit", x."foreignAmount"
      FROM "edited" m JOIN "misa_version_lines" x ON x."journalEntryId" = m."journalEntryId"
      UNION ALL
      SELECT -1, o."postingDate", o."currencyCode", x."accountId", x."partnerId",
        x."employeeId", x."debit", x."credit", x."foreignAmount"
      FROM "edited" m
      JOIN "journal_entries" o ON o."id" = m."journalEntryId"
        AND o."status"::text = ANY(${[...ON_BOOK_ENTRY_STATUSES]})
      JOIN "journal_entry_lines" x ON x."journalEntryId" = o."id"
    )
    SELECT "postingDate" < ${toDateColumn(range.from)} AS "isOpening", "accountId",
      "currencyCode", "partnerId", "employeeId",
      SUM("sign" * "debit") AS "debit", SUM("sign" * "credit") AS "credit",
      SUM(CASE WHEN "debit" > 0 THEN "sign" * COALESCE("foreignAmount", 0) ELSE 0 END)
        AS "foreignDebit",
      SUM(CASE WHEN "credit" > 0 THEN "sign" * COALESCE("foreignAmount", 0) ELSE 0 END)
        AS "foreignCredit"
    FROM "changes"
    WHERE "postingDate" <= ${toDateColumn(range.to)} AND "accountId" = ANY(${[...accountIds]})
    GROUP BY 1, "accountId", "currencyCode", "partnerId", "employeeId"`;
  const changesOf = (when: boolean): IMisaBalanceChange[] =>
    rows.filter(({ isOpening }) => isOpening === when);
  return { opening: changesOf(true), period: changesOf(false) };
};
