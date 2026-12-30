import { EAccountType, EJournalEntryStatus, ON_BOOK_ENTRY_STATUSES } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';

type TTx = Prisma.TransactionClient;

/** A row of a catalogue of FIN-02, by the column of an entry or of its lines that names it. */
export type TCatalogueRow =
  | { accountId: string }
  | { expenseItemId: string }
  | { projectId: string }
  | { projectItemId: string }
  | { fundSourceId: string }
  | { documentTypeId: string }
  | { templateId: string };

/** What an account still holds for one company, currency and party. Debit is positive. */
export interface IAccountRemainder {
  companyId: string;
  currencyCode: string;
  /** Both `null`: what the account holds for nobody, or what its lines without a party left. */
  partnerId: string | null;
  employeeId: string | null;
  /** In dong. */
  balance: number;
  /** In `currencyCode`; 0 for an account kept in dong. */
  foreignBalance: number;
}

/** What the books say is left in a fund source. Debit is positive. */
export interface IFundSourceBalance {
  /** In dong. */
  balance: number;
  /** In the currency of the source, 0 for one in dong: what QT-59 g asks of a foreign one. */
  foreignBalance: number;
}

/** The accounts to ask about: of these kinds, by what was posted up to the end of a period. */
export interface IAccountBalanceAsk {
  companyId: string;
  /** The last day of a period, `YYYY-MM-DD`: balances are kept by period. */
  asOf: string;
  types: readonly EAccountType[];
}

/** What is posted to the account itself; what its children hold is theirs. Debit is positive. */
export interface IAccountBalanceLeft {
  accountId: string;
  code: string;
  /** In dong. */
  balance: number;
}

const ON_BOOKS: Prisma.JournalEntryWhereInput = { status: { in: [...ON_BOOK_ENTRY_STATUSES] } };

/** The entries that name the row in the books, then those that do in their MISA version alone. */
const entriesNaming = (row: TCatalogueRow): Prisma.JournalEntryWhereInput[] => {
  if ('templateId' in row) {
    return [row];
  }
  return 'documentTypeId' in row
    ? [row, { misaVersion: row }]
    : [{ lines: { some: row } }, { misaVersion: { lines: { some: row } } }];
};

/** What an empty year took with it when it was deleted. */
export interface IDeletedReconciliation {
  discrepancyCount: number;
  reconciliationCount: number;
}

/**
 * What FIN-13 tells FIN-02 before a row of a catalogue is changed, deleted or put out of use
 * (fin02-needs C7 to C11). Everything runs on the client the caller gives and locks nothing; only
 * `clearReconciliationOfYear` and `deleteReconciliationOfYear` write.
 *
 * To act on an answer, the caller has to hold the row asked about FOR UPDATE before it asks: a
 * posting holds the rows its lines name FOR SHARE until it ends, so what is read after that lock is
 * all there is. It asks in a READ COMMITTED transaction, or, from one of `prisma.serializable`,
 * outside it (`writeBehindRowLock`): the snapshot of that one is older than the lock, and what was
 * posted while it waited stays unseen.
 *
 * A numbering rule and a rule of MISA say by themselves that they were used: `lockedAt` and
 * `firstUsedAt`, set by the first number given and by the first export.
 */
@Injectable()
export class CatalogueUsageService {
  /**
   * An entry names the row, a draft as one in the books; a cancelled one does not count (FIN-02
   * QT-09 a). Of one company, or of any.
   */
  hasLiveEntry(tx: TTx, row: TCatalogueRow, companyId?: string): Promise<boolean> {
    return this.isNamed(tx, row, { companyId, status: { not: EJournalEntryStatus.Cancelled } });
  }

  /** The same, cancelled entries too: the row was used and cannot be deleted (FIN-02 QT-02). */
  hasEntry(tx: TTx, row: TCatalogueRow, companyId?: string): Promise<boolean> {
    return this.isNamed(tx, row, { companyId });
  }

  /** FIN-02 QT-36 a: the first entry posted in the year locks its policies. */
  yearHasPostedEntry(tx: TTx, companyId: string, fiscalYearId: string): Promise<boolean> {
    return this.exists(tx, { ...ON_BOOKS, companyId, fiscalYearId });
  }

  /**
   * Any entry of the year, a draft or a cancelled one too, and one that an amendment moved out of
   * it: its history still names the period. The year keeps its dates and cannot be deleted (FIN-02
   * QT-15 c, QT-16 a).
   */
  yearHasEntry(tx: TTx, companyId: string, fiscalYearId: string): Promise<boolean> {
    return this.exists(tx, {
      companyId,
      OR: [{ fiscalYearId }, { revisions: { some: { previousPeriod: { fiscalYearId } } } }],
    });
  }

  /**
   * `yearHasEntry` for every year of the company at once: the ids of those that have one. Asked
   * year by year, so the first entry found answers for a year and the rest are not read.
   */
  async findYearsWithEntry(tx: TTx, companyId: string): Promise<Set<string>> {
    const years = await tx.$queryRaw<{ id: string }[]>`
      SELECT y."id" FROM "fiscal_years" y
      WHERE y."companyId" = ${companyId} AND (
        EXISTS (SELECT 1 FROM "journal_entries" e
          WHERE e."companyId" = y."companyId" AND e."fiscalYearId" = y."id")
        OR EXISTS (SELECT 1 FROM "journal_entry_revisions" r
          JOIN "accounting_periods" p ON p."id" = r."previousPeriodId"
          WHERE p."fiscalYearId" = y."id"))`;
    return new Set(years.map(({ id }) => id));
  }

  /**
   * The periods of the empty year are about to be made anew (FIN-02 UC 4.3 luồng sửa 1): the lines
   * at them go, as with the year itself (`deleteReconciliationOfYear`). The reconciliations run for
   * them, one each time "Khóa kỳ" is opened, stay as history (QT-58) but name no period any more.
   * The caller has refused a year that has data before, and deletes the periods with the same `tx`.
   * Answers how many lines went, for the audit log.
   */
  async clearReconciliationOfYear(
    tx: TTx,
    companyId: string,
    fiscalYearId: string,
  ): Promise<number> {
    const discrepancyCount = await this.deleteDiscrepanciesOfYear(tx, companyId, fiscalYearId);
    await this.releaseRunsOfYear(tx, companyId, fiscalYearId);
    return discrepancyCount;
  }

  /**
   * The empty year itself is about to be deleted (FIN-02 UC 4.3 luồng sửa 4): what the
   * reconciliations left at its periods goes with it. A difference of the year before runs on into
   * periods nothing was posted to, so an empty year may have lines too: they go with their notes
   * and the links to their files. The files stay in the store, as documents to keep (FIN-21 QT-22).
   *
   * A run compares every balance of the company, so it may also have found or closed a line of
   * another year: that run is only let go. Answers how many of each went, for the audit log.
   */
  async deleteReconciliationOfYear(
    tx: TTx,
    companyId: string,
    fiscalYearId: string,
  ): Promise<IDeletedReconciliation> {
    const discrepancyCount = await this.deleteDiscrepanciesOfYear(tx, companyId, fiscalYearId);
    const runs = await tx.balanceReconciliationRun.deleteMany({
      where: {
        companyId,
        period: { fiscalYearId },
        discrepancies: { none: {} },
        closedDiscrepancies: { none: {} },
      },
    });
    await this.releaseRunsOfYear(tx, companyId, fiscalYearId);
    return { discrepancyCount, reconciliationCount: runs.count };
  }

  companyHasPostedEntry(tx: TTx, companyId: string): Promise<boolean> {
    return this.exists(tx, { ...ON_BOOKS, companyId });
  }

  /** FIN-02 QT-75 c: the year gave an entry number, so the rule changes from the next one only. */
  async yearHasEntryNumber(tx: TTx, companyId: string, fiscalYearId: string): Promise<boolean> {
    const counter = await tx.journalNumberCounter.findUnique({
      where: { companyId_fiscalYearId: { companyId, fiscalYearId } },
      select: { lastSeq: true },
    });
    return counter !== null && counter.lastSeq > 0;
  }

  /**
   * FIN-02 QT-10: what is left on the account over every day, for each currency and party; nothing
   * when it is all settled. 5.000.000 owed by one customer and to another is two rows, not none.
   * Of one company, or of all of them for an account they share. A partner merged since counts for
   * the one kept (QT-37), as in `PartnerEntriesService`: what the two owe one another is settled.
   */
  async findAccountRemainders(
    tx: TTx,
    accountId: string,
    companyId?: string,
  ): Promise<IAccountRemainder[]> {
    const ofCompany =
      companyId === undefined ? Prisma.empty : Prisma.sql`AND "companyId" = ${companyId}`;
    // What the parties do not explain is a row of its own: a line may name nobody, and an account
    // may have begun to ask for a party after its first entries.
    return tx.$queryRaw<IAccountRemainder[]>`
      WITH "party" AS (
        SELECT "companyId", "currencyCode", "keptId" AS "partnerId", "employeeId",
          SUM("debit" - "credit") AS "balance",
          SUM("foreignDebit" - "foreignCredit") AS "foreignBalance"
        FROM (
          SELECT b.*, COALESCE(p."mergedIntoId", b."partnerId") AS "keptId"
          FROM "account_party_balances" b LEFT JOIN "partners" p ON p."id" = b."partnerId"
        ) AS "kept"
        WHERE "accountId" = ${accountId} ${ofCompany}
        GROUP BY "companyId", "currencyCode", "keptId", "employeeId"
      ), "remainder" AS (
        SELECT * FROM "party"
        UNION ALL
        SELECT "companyId", "currencyCode", NULL, NULL, SUM("balance"), SUM("foreignBalance")
        FROM (
          SELECT "companyId", "currencyCode", "debit" - "credit" AS "balance",
            "foreignDebit" - "foreignCredit" AS "foreignBalance"
          FROM "account_balances" WHERE "accountId" = ${accountId} ${ofCompany}
          UNION ALL
          SELECT "companyId", "currencyCode", -"balance", -"foreignBalance" FROM "party"
        ) AS "all"
        GROUP BY "companyId", "currencyCode"
      )
      SELECT "companyId", "currencyCode", "partnerId", "employeeId",
        "balance"::double precision AS "balance",
        "foreignBalance"::double precision AS "foreignBalance"
      FROM "remainder" WHERE "balance" <> 0 OR "foreignBalance" <> 0
      ORDER BY "companyId", "currencyCode", "partnerId", "employeeId"`;
  }

  /**
   * FIN-02 UC 4.4, 4c: the accounts of these kinds not settled at the end of a period, by code. An
   * account with children is one of them when something posted to it before is left.
   */
  findAccountBalances(
    tx: TTx,
    { companyId, asOf, types }: IAccountBalanceAsk,
  ): Promise<IAccountBalanceLeft[]> {
    return tx.$queryRaw<IAccountBalanceLeft[]>`
      SELECT a."id" AS "accountId", a."code",
        SUM(b."debit" - b."credit")::double precision AS "balance"
      FROM "account_balances" b
      JOIN "accounting_periods" p ON p."id" = b."periodId"
      JOIN "accounts" a ON a."id" = b."accountId"
      WHERE b."companyId" = ${companyId} AND p."endDate" <= ${toDateColumn(asOf)}
        AND a."type"::text = ANY(${[...types]}::text[])
      GROUP BY a."id", a."code"
      HAVING SUM(b."debit" - b."credit") <> 0
      ORDER BY a."code"`;
  }

  /**
   * FIN-02 QT-59 g: what the books leave in each fund source, by the entries posted up to `asOf`
   * (`YYYY-MM-DD`), or all of them. Every source asked for has a balance, 0 for one never used.
   */
  async readFundSourceBalances(
    tx: TTx,
    fundSourceIds: readonly string[],
    asOf?: string,
  ): Promise<Map<string, IFundSourceBalance>> {
    const balances = new Map<string, IFundSourceBalance>(
      fundSourceIds.map((id) => [id, { balance: 0, foreignBalance: 0 }]),
    );
    const upTo =
      asOf === undefined ? Prisma.empty : Prisma.sql`AND l."postingDate" <= ${toDateColumn(asOf)}`;
    const rows = await tx.$queryRaw<(IFundSourceBalance & { id: string })[]>`
      SELECT l."fundSourceId" AS "id",
        SUM(l."debit" - l."credit")::double precision AS "balance",
        COALESCE(SUM(CASE
          WHEN e."currencyCode" <> s."currencyCode" THEN 0
          WHEN l."debit" > 0 THEN l."foreignAmount"
          ELSE -l."foreignAmount" END), 0)::double precision AS "foreignBalance"
      FROM "journal_entry_lines" l
      JOIN "journal_entries" e ON e."id" = l."journalEntryId"
      JOIN "cash_sources" s ON s."id" = l."fundSourceId"
      WHERE l."fundSourceId" = ANY(${[...fundSourceIds]}::text[])
        AND e."status"::text = ANY(${[...ON_BOOK_ENTRY_STATUSES]}::text[]) ${upTo}
      GROUP BY l."fundSourceId"`;
    for (const { id, balance, foreignBalance } of rows) {
      balances.set(id, { balance, foreignBalance });
    }
    return balances;
  }

  /** One question per version: each finds its lines by their index. */
  private async isNamed(
    tx: TTx,
    row: TCatalogueRow,
    where: Prisma.JournalEntryWhereInput,
  ): Promise<boolean> {
    for (const naming of entriesNaming(row)) {
      if (await this.exists(tx, { ...naming, ...where })) {
        return true;
      }
    }
    return false;
  }

  private async exists(tx: TTx, where: Prisma.JournalEntryWhereInput): Promise<boolean> {
    return (await tx.journalEntry.findFirst({ where, select: { id: true } })) !== null;
  }

  private async deleteDiscrepanciesOfYear(
    tx: TTx,
    companyId: string,
    fiscalYearId: string,
  ): Promise<number> {
    const ofYear = { companyId, period: { fiscalYearId } };
    await tx.balanceDiscrepancyAttachment.deleteMany({ where: { discrepancy: ofYear } });
    const { count } = await tx.balanceDiscrepancy.deleteMany({ where: ofYear });
    return count;
  }

  private async releaseRunsOfYear(tx: TTx, companyId: string, fiscalYearId: string): Promise<void> {
    await tx.balanceReconciliationRun.updateMany({
      where: { companyId, period: { fiscalYearId } },
      data: { periodId: null },
    });
  }
}
