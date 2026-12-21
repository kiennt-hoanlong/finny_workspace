import { EJournalEntryStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { visibleAt } from '../accounts/account.view';
import {
  ACCOUNT_ROW_KEY,
  composeMismatches,
  IBalanceMismatch,
  IBalanceTurnover,
} from './balance-comparison.rules';
import {
  composeBalanceAccountSets,
  EMPLOYEE_KEY_PREFIX,
  IBalanceAccountSets,
  PARTNER_KEY_PREFIX,
} from './ledger-balance.rules';
import { bucketedLines } from './ledger-balance.sql';

type TTx = Prisma.TransactionClient;

/** The entries that count in the books (D-02): a cancelled one left them, a draft is not in yet. */
const IN_BOOKS: EJournalEntryStatus[] = [EJournalEntryStatus.Posted, EJournalEntryStatus.Reversed];

const TURNOVER_COLUMNS = Prisma.sql`"periodId", "accountId", "partyKey", "currencyCode",
  "storedDebit", "recomputedDebit", "storedCredit", "recomputedCredit", "storedForeignDebit",
  "recomputedForeignDebit", "storedForeignCredit", "recomputedForeignCredit"`;

export interface IBalanceComparisonAsk {
  companyId: string;
  /** The day of the run, `YYYY-MM-DD`: how far its periods go. */
  day: string;
  /** Only these accounts. Left out: every account. */
  accountIds?: readonly string[];
}

/**
 * The balances kept (D-02) next to what the lines of the ledger add up to (QT-55), in one statement
 * and so in one snapshot, whatever else is written meanwhile. The caller decides what that snapshot
 * is: the one of the whole nightly read, or the books held still by `LedgerWriteService.run`.
 */
@Injectable()
export class BalanceComparisonService {
  /** Every balance the ledger does not confirm, one for each period, account and party. */
  async compare(
    tx: TTx,
    { companyId, day, accountIds }: IBalanceComparisonAsk,
  ): Promise<IBalanceMismatch[]> {
    const compared = await this.composeCompared(tx, companyId, accountIds);
    const turnover = await tx.$queryRaw<IBalanceTurnover[]>`${compared}
      SELECT ${TURNOVER_COLUMNS} FROM "compared"
      WHERE ("accountId", "partyKey") IN (
        SELECT "accountId", "partyKey" FROM "compared" WHERE "isOff")`;
    if (turnover.length === 0) {
      return [];
    }
    const periods = await tx.accountingPeriod.findMany({
      where: { companyId },
      orderBy: { startDate: 'asc' },
      select: { id: true, startDate: true },
    });
    return composeMismatches(
      turnover,
      periods.map(({ id, startDate }) => ({ id, startDate: fromDateColumn(startDate) })),
      day,
    );
  }

  /**
   * QT-76: writes what the ledger adds up to over every row that says otherwise, of every period,
   * locked ones too. Answers those rows as they were and as they are now. The caller holds the books.
   */
  async rebuild(tx: TTx, companyId: string, at: Date): Promise<IBalanceTurnover[]> {
    const compared = await this.composeCompared(tx, companyId);
    const changed = await tx.$queryRaw<IBalanceTurnover[]>`${compared}
      SELECT ${TURNOVER_COLUMNS} FROM "compared" WHERE "isOff"
      ORDER BY "periodId", "accountId", "partyKey", "currencyCode"`;
    if (changed.length === 0) {
      return [];
    }
    await tx.$executeRaw`${compared}
      INSERT INTO "account_balances" ("companyId", "periodId", "accountId", "currencyCode",
        "debit", "credit", "foreignDebit", "foreignCredit", "updatedAt")
      SELECT ${companyId}, "periodId", "accountId", "currencyCode", "recomputedDebit",
        "recomputedCredit", "recomputedForeignDebit", "recomputedForeignCredit", ${at}
      FROM "compared" WHERE "isOff" AND "partyKey" = ${ACCOUNT_ROW_KEY}
      ON CONFLICT ("companyId", "periodId", "accountId", "currencyCode") DO UPDATE SET
        "debit" = EXCLUDED."debit", "credit" = EXCLUDED."credit",
        "foreignDebit" = EXCLUDED."foreignDebit", "foreignCredit" = EXCLUDED."foreignCredit",
        "updatedAt" = EXCLUDED."updatedAt"`;
    await tx.$executeRaw`${compared}
      INSERT INTO "account_party_balances" ("id", "companyId", "periodId", "accountId",
        "currencyCode", "partnerId", "employeeId", "partyKey", "debit", "credit", "foreignDebit",
        "foreignCredit", "updatedAt")
      SELECT gen_random_uuid()::text, ${companyId}, "periodId", "accountId", "currencyCode",
        CASE WHEN starts_with("partyKey", ${PARTNER_KEY_PREFIX})
          THEN substr("partyKey", ${PARTNER_KEY_PREFIX.length + 1}::integer) END,
        CASE WHEN starts_with("partyKey", ${EMPLOYEE_KEY_PREFIX})
          THEN substr("partyKey", ${EMPLOYEE_KEY_PREFIX.length + 1}::integer) END,
        "partyKey", "recomputedDebit", "recomputedCredit", "recomputedForeignDebit",
        "recomputedForeignCredit", ${at}
      FROM "compared" WHERE "isOff" AND "partyKey" <> ${ACCOUNT_ROW_KEY}
      ON CONFLICT ("companyId", "periodId", "accountId", "currencyCode", "partyKey") DO UPDATE SET
        "debit" = EXCLUDED."debit", "credit" = EXCLUDED."credit",
        "foreignDebit" = EXCLUDED."foreignDebit", "foreignCredit" = EXCLUDED."foreignCredit",
        "updatedAt" = EXCLUDED."updatedAt"`;
    return changed;
  }

  /**
   * `WITH ... "compared"`: a row for each period, account, party (`-` for the account itself) and
   * currency that is kept or that the ledger has lines for, with `"isOff"` when the two disagree.
   */
  private async composeCompared(
    tx: TTx,
    companyId: string,
    accountIds?: readonly string[],
  ): Promise<Prisma.Sql> {
    const accounts = await tx.account.findMany({
      where: visibleAt(companyId),
      select: {
        id: true,
        tracksForeignCurrency: true,
        tracksPartner: true,
        requiresEmployee: true,
      },
    });
    const sets = composeBalanceAccountSets(accounts);
    const ofAccounts = (column: Prisma.Sql): Prisma.Sql =>
      accountIds === undefined
        ? Prisma.empty
        : Prisma.sql`AND ${column} = ANY(${[...accountIds]}::text[])`;
    const lines = bucketedLines(
      Prisma.sql`"entry"."companyId" = ${companyId}
        AND "entry"."status"::text = ANY(${IN_BOOKS}::text[])
        ${ofAccounts(Prisma.sql`"line"."accountId"`)}`,
      sets,
    );
    return Prisma.sql`${lines}, "parties" AS (
        SELECT *, ${this.composePartyKey(sets)} AS "partyKey" FROM "amounts"
      ), "recomputed" AS (
        SELECT "periodId", "accountId", ${ACCOUNT_ROW_KEY}::text AS "partyKey",
          "currencyCode"::text AS "currencyCode", SUM("debit") AS "debit",
          SUM("credit") AS "credit", SUM("foreignDebit") AS "foreignDebit",
          SUM("foreignCredit") AS "foreignCredit"
        FROM "parties"
        GROUP BY "periodId", "accountId", "currencyCode"
        UNION ALL
        SELECT "periodId", "accountId", "partyKey", "currencyCode"::text, SUM("debit"),
          SUM("credit"), SUM("foreignDebit"), SUM("foreignCredit")
        FROM "parties"
        WHERE "partyKey" IS NOT NULL
        GROUP BY "periodId", "accountId", "partyKey", "currencyCode"
      ), "stored" AS (
        SELECT "periodId", "accountId", ${ACCOUNT_ROW_KEY}::text AS "partyKey",
          "currencyCode"::text AS "currencyCode", "debit", "credit", "foreignDebit", "foreignCredit"
        FROM "account_balances"
        WHERE "companyId" = ${companyId} ${ofAccounts(Prisma.sql`"accountId"`)}
        UNION ALL
        SELECT "periodId", "accountId", "partyKey"::text, "currencyCode"::text, "debit", "credit",
          "foreignDebit", "foreignCredit"
        FROM "account_party_balances"
        WHERE "companyId" = ${companyId} ${ofAccounts(Prisma.sql`"accountId"`)}
      ), "turnover" AS (
        SELECT "periodId", "accountId", "partyKey", "currencyCode",
          COALESCE("stored"."debit", 0) AS "storedDebit",
          COALESCE("recomputed"."debit", 0) AS "recomputedDebit",
          COALESCE("stored"."credit", 0) AS "storedCredit",
          COALESCE("recomputed"."credit", 0) AS "recomputedCredit",
          COALESCE("stored"."foreignDebit", 0) AS "storedForeignDebit",
          COALESCE("recomputed"."foreignDebit", 0) AS "recomputedForeignDebit",
          COALESCE("stored"."foreignCredit", 0) AS "storedForeignCredit",
          COALESCE("recomputed"."foreignCredit", 0) AS "recomputedForeignCredit"
        FROM "stored" FULL JOIN "recomputed"
          USING ("periodId", "accountId", "partyKey", "currencyCode")
      ), "compared" AS (
        SELECT *, "storedDebit" <> "recomputedDebit" OR "storedCredit" <> "recomputedCredit"
          OR "storedForeignDebit" <> "recomputedForeignDebit"
          OR "storedForeignCredit" <> "recomputedForeignCredit" AS "isOff"
        FROM "turnover"
      )`;
  }

  /** `composePartyKey` in SQL: by employee or by partner, as `partyDimensionOf` sorted the accounts. */
  private composePartyKey({ partnerIds, employeeIds }: IBalanceAccountSets): Prisma.Sql {
    return Prisma.sql`CASE
      WHEN "accountId" = ANY(${employeeIds}::text[]) AND "employeeId" IS NOT NULL
        THEN ${EMPLOYEE_KEY_PREFIX} || "employeeId"
      WHEN "accountId" = ANY(${partnerIds}::text[]) AND "partnerId" IS NOT NULL
        THEN ${PARTNER_KEY_PREFIX} || "partnerId"
      WHEN "accountId" = ANY(${partnerIds}::text[]) AND "employeeId" IS NOT NULL
        THEN ${EMPLOYEE_KEY_PREFIX} || "employeeId" END`;
  }
}
