import { ACCOUNTING_CURRENCY } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  composeBalanceAccountSets,
  EMPLOYEE_KEY_PREFIX,
  IBalanceAccount,
  IBalanceAccountSets,
  PARTNER_KEY_PREFIX,
} from './ledger-balance.rules';

type TTx = Prisma.TransactionClient;

/** 1 adds the lines to the balances, -1 takes them away. */
export type TBalanceSign = 1 | -1;

export interface IBalanceChange {
  companyId: string;
  /** Entries of the company; a payroll import posts thousands at once. */
  entryIds: readonly string[];
  /**
   * The account of every line of the entries, as `LedgerCatalogService.readAccounts` answers them
   * under the lock of the caller: which currency and which party each line is kept under.
   */
  accounts: ReadonlyMap<string, IBalanceAccount>;
  sign: TBalanceSign;
  at: Date;
}

/** How many rows of each table the change added or moved. */
export interface IBalanceChangeResult {
  accountRows: number;
  partyRows: number;
}

/**
 * The lines of the entries with the currency bucket of `balanceBucket` and their foreign amounts
 * split by side, foreign amounts only in a bucket that is not VND (data-design 3.9).
 */
const bucketedLines = (
  { companyId, entryIds }: IBalanceChange,
  { foreignCurrencyIds }: IBalanceAccountSets,
): Prisma.Sql => Prisma.sql`
  WITH "bucketed" AS (
    SELECT "entry"."companyId", "entry"."periodId", "line"."accountId", "line"."partnerId",
      "line"."employeeId", "line"."debit", "line"."credit", "line"."foreignAmount",
      CASE WHEN "line"."accountId" = ANY(${foreignCurrencyIds}::text[])
        THEN "entry"."currencyCode" ELSE ${ACCOUNTING_CURRENCY} END AS "currencyCode"
    FROM "journal_entry_lines" AS "line"
    JOIN "journal_entries" AS "entry" ON "entry"."id" = "line"."journalEntryId"
    WHERE "entry"."companyId" = ${companyId} AND "entry"."id" = ANY(${[...entryIds]}::text[])
  ), "amounts" AS (
    SELECT *,
      CASE WHEN "currencyCode" <> ${ACCOUNTING_CURRENCY} AND "debit" > 0
        THEN COALESCE("foreignAmount", 0) ELSE 0 END AS "foreignDebit",
      CASE WHEN "currencyCode" <> ${ACCOUNTING_CURRENCY} AND "credit" > 0
        THEN COALESCE("foreignAmount", 0) ELSE 0 END AS "foreignCredit"
    FROM "bucketed"
  )`;

/**
 * The turnover of each period kept per account and per party (D-02, QT-32 to QT-35), moved by the
 * writes that change the books. It reads the lines of the entries as they are when it runs: to take
 * an entry away before amending it, call it before the lines change.
 */
@Injectable()
export class LedgerBalanceService {
  /**
   * Adds the lines of the entries to `account_balances` and `account_party_balances` of their
   * period, or takes them away with sign -1: posting, amending, cancelling, a payroll import posted
   * or cancelled at once (data-design 5.2 step 8, 5.4 steps 7 and 9, 5.5, 5.8).
   *
   * One statement a table, whatever the number of entries: the lines are added up by the key of
   * the row inside the statement, since two lines of one account (Nợ 6427 for two departments)
   * hitting the same row in one INSERT ... ON CONFLICT would fail the transaction (error 21000).
   *
   * Runs in the transaction of `LedgerWriteService.run`, whose lock on the books keeps every other
   * write of the company out: it takes no lock of its own. Whether the entries may move the books
   * (posted, of an open period) is the caller's to check.
   */
  async applyEntries(tx: TTx, change: IBalanceChange): Promise<IBalanceChangeResult> {
    if (change.entryIds.length === 0) {
      return { accountRows: 0, partyRows: 0 };
    }
    await this.assertAccountsKnown(tx, change);
    const sets = composeBalanceAccountSets(change.accounts.values());
    const lines = bucketedLines(change, sets);
    const accountRows = await tx.$executeRaw(this.composeAccountUpsert(lines, change));
    const partyRows = await tx.$executeRaw(this.composePartyUpsert(lines, change, sets));
    return { accountRows, partyRows };
  }

  /**
   * An account left out of the map would put its lines under VND and out of the party balances
   * without a word: refuse to run instead.
   */
  private async assertAccountsKnown(
    tx: TTx,
    { companyId, entryIds, accounts }: IBalanceChange,
  ): Promise<void> {
    const used = await tx.journalEntryLine.findMany({
      where: { companyId, journalEntryId: { in: [...entryIds] } },
      distinct: ['accountId'],
      select: { accountId: true },
    });
    const missing = used.filter(({ accountId }) => !accounts.has(accountId));
    if (missing.length > 0) {
      const ids = missing.map(({ accountId }) => accountId).join(', ');
      throw new Error(`The balances were not given the accounts ${ids} of the lines`);
    }
  }

  private composeAccountUpsert(lines: Prisma.Sql, { sign, at }: IBalanceChange): Prisma.Sql {
    return Prisma.sql`${lines}
      INSERT INTO "account_balances" AS "balance" ("companyId", "periodId", "accountId",
        "currencyCode", "debit", "credit", "foreignDebit", "foreignCredit", "updatedAt")
      SELECT "companyId", "periodId", "accountId", "currencyCode",
        ${sign}::integer * SUM("debit"), ${sign}::integer * SUM("credit"),
        ${sign}::integer * SUM("foreignDebit"), ${sign}::integer * SUM("foreignCredit"), ${at}
      FROM "amounts"
      GROUP BY "companyId", "periodId", "accountId", "currencyCode"
      ON CONFLICT ("companyId", "periodId", "accountId", "currencyCode") DO UPDATE SET
        "debit" = "balance"."debit" + EXCLUDED."debit",
        "credit" = "balance"."credit" + EXCLUDED."credit",
        "foreignDebit" = "balance"."foreignDebit" + EXCLUDED."foreignDebit",
        "foreignCredit" = "balance"."foreignCredit" + EXCLUDED."foreignCredit",
        "updatedAt" = EXCLUDED."updatedAt"`;
  }

  /**
   * Data-design 3.10: only the lines of an account kept by party, under the partner or the
   * employee its dimension names (`partyDimensionOf`, `composePartyKey`); a line that names nobody
   * of that dimension stays out. The partner is the one typed, also after a merge (QT-37).
   */
  private composePartyUpsert(
    lines: Prisma.Sql,
    { sign, at }: IBalanceChange,
    { partnerIds, employeeIds }: IBalanceAccountSets,
  ): Prisma.Sql {
    return Prisma.sql`${lines}, "parties" AS (
        SELECT "companyId", "periodId", "accountId", "currencyCode", "debit", "credit",
          "foreignDebit", "foreignCredit",
          CASE WHEN "accountId" = ANY(${partnerIds}::text[]) THEN "partnerId" END AS "partnerId",
          CASE WHEN "accountId" = ANY(${employeeIds}::text[]) THEN "employeeId" END AS "employeeId"
        FROM "amounts"
      )
      INSERT INTO "account_party_balances" AS "balance" ("id", "companyId", "periodId",
        "accountId", "currencyCode", "partnerId", "employeeId", "partyKey", "debit", "credit",
        "foreignDebit", "foreignCredit", "updatedAt")
      SELECT gen_random_uuid()::text, "companyId", "periodId", "accountId", "currencyCode",
        "partnerId", "employeeId",
        CASE WHEN "partnerId" IS NOT NULL THEN ${PARTNER_KEY_PREFIX} || "partnerId"
          ELSE ${EMPLOYEE_KEY_PREFIX} || "employeeId" END,
        ${sign}::integer * SUM("debit"), ${sign}::integer * SUM("credit"),
        ${sign}::integer * SUM("foreignDebit"), ${sign}::integer * SUM("foreignCredit"), ${at}
      FROM "parties"
      WHERE num_nonnulls("partnerId", "employeeId") = 1
      GROUP BY "companyId", "periodId", "accountId", "currencyCode", "partnerId", "employeeId"
      ON CONFLICT ("companyId", "periodId", "accountId", "currencyCode", "partyKey") DO UPDATE SET
        "debit" = "balance"."debit" + EXCLUDED."debit",
        "credit" = "balance"."credit" + EXCLUDED."credit",
        "foreignDebit" = "balance"."foreignDebit" + EXCLUDED."foreignDebit",
        "foreignCredit" = "balance"."foreignCredit" + EXCLUDED."foreignCredit",
        "updatedAt" = EXCLUDED."updatedAt"`;
  }
}
