import { ACCOUNTING_CURRENCY } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IBalanceAccountSets } from './ledger-balance.rules';

/**
 * `WITH "bucketed", "amounts"`: the lines of the entries `entries` picks (a condition on `"entry"`
 * and `"line"`), with the currency bucket of `balanceBucket` and their foreign amounts split by
 * side, foreign amounts only in a bucket that is not VND (data-design 3.9). Posting, making the
 * balances again and comparing them with the ledger all read the lines through it.
 */
export const bucketedLines = (
  entries: Prisma.Sql,
  { foreignCurrencyIds }: Pick<IBalanceAccountSets, 'foreignCurrencyIds'>,
): Prisma.Sql => Prisma.sql`
  WITH "bucketed" AS (
    SELECT "entry"."companyId", "entry"."periodId", "line"."accountId", "line"."partnerId",
      "line"."employeeId", "line"."debit", "line"."credit", "line"."foreignAmount",
      CASE WHEN "line"."accountId" = ANY(${foreignCurrencyIds}::text[])
        THEN "entry"."currencyCode" ELSE ${ACCOUNTING_CURRENCY} END AS "currencyCode"
    FROM "journal_entry_lines" AS "line"
    JOIN "journal_entries" AS "entry" ON "entry"."id" = "line"."journalEntryId"
    WHERE ${entries}
  ), "amounts" AS (
    SELECT *,
      CASE WHEN "currencyCode" <> ${ACCOUNTING_CURRENCY} AND "debit" > 0
        THEN COALESCE("foreignAmount", 0) ELSE 0 END AS "foreignDebit",
      CASE WHEN "currencyCode" <> ${ACCOUNTING_CURRENCY} AND "credit" > 0
        THEN COALESCE("foreignAmount", 0) ELSE 0 END AS "foreignCredit"
    FROM "bucketed"
  )`;
