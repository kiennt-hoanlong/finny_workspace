import {
  EAuditModule,
  EJournalEntryOrigin,
  EManualEntryControl,
  EPermissionAction,
  EExchangeRateType,
  GENERAL_JOURNAL_PAGE_SIZE,
  hasPermission,
  IGeneralJournalLine,
  IGeneralJournalMeta,
  IGeneralJournalQuery,
  ON_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { LockStatus, Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { visibleAt } from '../accounts/account.view';
import { pickCurrentPeriodId } from './accounting-overview.rules';
import { IDayRange, mergeContraAccountTexts, monthOf, readRangeAsk } from './general-journal.rules';
import {
  holdsJournalCell,
  IJournalAccess,
  JournalAccessService,
  seesPayroll,
} from './journal-access.service';
import { journalEntryErrors } from './journal-entry.errors';
import { PAYABLE_TO_EMPLOYEES } from './journal-payroll.rules';
import { entrySearchSql } from './journal-search.sql';
import { isAttachmentRequired, PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';

type TMetaExtra = Omit<IGeneralJournalMeta, 'page' | 'limit' | 'total' | 'totalPages'>;

/** A page of the journal: its `meta` carries the totals and the marks of the page. */
export class GeneralJournalPage extends PaginatedResult<IGeneralJournalLine> {
  override readonly meta: IGeneralJournalMeta;

  constructor(page: PaginatedResult<IGeneralJournalLine>, extra: TMetaExtra) {
    super(page.items, page.meta.total, page.meta);
    this.meta = { ...page.meta, ...extra };
  }
}

/**
 * What the query of the journal needs from the catalogues of FIN-02, read through Prisma before it
 * runs: no SQL of FIN-13 reads the tables of another module (data-design 1).
 */
interface ICatalogFacts {
  /** QT-59 d: the accounts 334 and the expense item "Lương" the company sees. */
  payrollAccountIds: string[];
  payrollItemIds: string[];
  /** QT-11 e: the voucher types whose entries need a file at the company. */
  fileAskingTypeIds: string[];
  /** QT-68: the accounts on which an entry made by hand needs a file. */
  sensitiveAccountIds: string[];
}

/** Everything the query filters by, checked. */
interface IJournalScope extends ICatalogFacts {
  companyId: string;
  range: IDayRange;
  query: IGeneralJournalQuery;
  canSeePayroll: boolean;
}

/** A row of the page as the query gives it. */
interface IJournalRow {
  entryId: string;
  lineNo: number;
  accountId: string;
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
  lineDescription: string | null;
  contraTexts: string[];
  payrollMasked: boolean;
  entryNumber: string;
  postingDate: Date;
  documentNumber: string;
  documentDate: Date;
  entryDescription: string;
  postedAt: Date;
  needsMisaReexport: boolean;
  missingAttachment: boolean;
}

interface ITotalsRow {
  total: number;
  totalDebit: Prisma.Decimal;
  totalCredit: Prisma.Decimal;
}

const { PayrollImport, Manual } = EJournalEntryOrigin;

/**
 * The rows of the journal as one SQL text: the entries kept by the filters with their "Thiếu tệp"
 * mark (QT-11 e, `findMissingAttachmentReasons` in SQL), their lines, and the lines a caller who
 * may not see pay reads added up per entry, account and side (QT-59 d, `maskPayrollLines` in SQL):
 * the page is cut after that, so every page and the totals tell the same story. Only the tables of
 * FIN-13.
 */
const rowsSql = ({
  companyId,
  range,
  query,
  canSeePayroll,
  ...facts
}: IJournalScope): Prisma.Sql => {
  const statuses = query.status === undefined ? [...ON_BOOK_ENTRY_STATUSES] : [query.status];
  const words = query.q ?? '';
  const and = (condition: boolean, sql: Prisma.Sql): Prisma.Sql =>
    condition ? Prisma.sql`AND ${sql}` : Prisma.empty;
  return Prisma.sql`
    WITH "scoped" AS (
      SELECT e."id", e."entryNumber", e."entryNumberSeq", e."postingDate", e."documentNumber",
        e."documentDate", e."description", e."origin", e."postedAt", e."needsMisaReexport",
        (NOT EXISTS (
            SELECT 1 FROM "journal_entry_attachments" a
            WHERE a."journalEntryId" = e."id" AND a."detachedAt" IS NULL)
          AND e."origin" <> ${PayrollImport}::"JournalEntryOrigin"
          AND (COALESCE(e."documentTypeId" = ANY(${facts.fileAskingTypeIds}), false)
            OR (e."origin" = ${Manual}::"JournalEntryOrigin" AND EXISTS (
              SELECT 1 FROM "journal_entry_lines" s
              WHERE s."journalEntryId" = e."id" AND s."accountId" = ANY(${facts.sensitiveAccountIds})))
            OR EXISTS (
              SELECT 1 FROM "journal_entry_lines" c
              WHERE c."journalEntryId" = e."id"
                AND c."rateType" = ${EExchangeRateType.Contract}::"ExchangeRateType"))
        ) AS "missingAttachment"
      FROM "journal_entries" e
      WHERE e."companyId" = ${companyId}
        AND e."status"::text = ANY(${statuses})
        AND e."postingDate" BETWEEN ${toDateColumn(range.from)} AND ${toDateColumn(range.to)}
        ${and(query.kind !== undefined, Prisma.sql`e."kind"::text = ${query.kind}`)}
        ${and(query.documentTypeId !== undefined, Prisma.sql`e."documentTypeId" = ${query.documentTypeId}`)}
        ${and(query.createdById !== undefined, Prisma.sql`e."createdById" = ${query.createdById}`)}
        ${and(query.needsMisaReexport === true, Prisma.sql`e."needsMisaReexport"`)}
        ${and(words !== '', entrySearchSql({ words, canSeePayroll, withExpectedNumber: false }))}
    ),
    "entries" AS (
      SELECT * FROM "scoped"
      ${query.missingAttachment === true ? Prisma.sql`WHERE "missingAttachment"` : Prisma.empty}
    ),
    "lines" AS (
      SELECT l."journalEntryId", l."lineNo", l."accountId", l."debit", l."credit", l."description",
        l."contraAccountText", l."employeeId",
        (NOT ${canSeePayroll}::boolean AND (e."origin" = ${PayrollImport}::"JournalEntryOrigin"
          OR l."accountId" = ANY(${facts.payrollAccountIds})
          OR COALESCE(l."expenseItemId" = ANY(${facts.payrollItemIds}), false))) AS "masked"
      FROM "journal_entry_lines" l JOIN "entries" e ON e."id" = l."journalEntryId"
      WHERE TRUE
        ${and(query.accountId !== undefined, Prisma.sql`l."accountId" = ${query.accountId}`)}
        ${and(query.partnerId !== undefined, Prisma.sql`l."partnerId" = ${query.partnerId}`)}
    ),
    "rows" AS (
      SELECT "journalEntryId" AS "entryId", "lineNo", "accountId", "debit", "credit",
        "description" AS "lineDescription", ARRAY["contraAccountText"] AS "contraTexts",
        FALSE AS "payrollMasked"
      FROM "lines"
      WHERE NOT "masked"
        ${and(query.employeeId !== undefined, Prisma.sql`"employeeId" = ${query.employeeId}`)}
      UNION ALL
      SELECT "journalEntryId", MIN("lineNo"), "accountId", SUM("debit"), SUM("credit"), NULL,
        array_agg("contraAccountText" ORDER BY "lineNo"), TRUE
      FROM "lines"
      WHERE "masked"
      GROUP BY "journalEntryId", "accountId", "debit" > 0
    )`;
};

/**
 * Route 4.1 (UC 4.7, QT-38): "Sổ Nhật ký chung", the lines of the entries in the books of the working
 * company, by posting date, entry number and line number, 50 a page, with the totals of every line
 * the filters keep.
 */
@Injectable()
export class GeneralJournalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
  ) {}

  async read(
    user: IAuthUser,
    query: IGeneralJournalQuery & { page: number },
    now = new Date(),
  ): Promise<GeneralJournalPage> {
    const companyId = workingCompanyOf(user);
    const [access, range, facts] = await Promise.all([
      this.access.read(user.id, companyId),
      this.resolveRange(companyId, query, calendarDateOf(now)),
      this.readCatalogFacts(companyId),
    ]);
    const scope: IJournalScope = {
      companyId,
      range,
      query,
      canSeePayroll: seesPayroll(access),
      ...facts,
    };
    const rows = rowsSql(scope);
    const offset = (query.page - 1) * GENERAL_JOURNAL_PAGE_SIZE;
    // One snapshot: the page, its totals and the counts of the company agree.
    const [pageRows, totals, needsMisaReexportCount, onBookEntry] = await this.prisma.$transaction(
      [
        this.prisma.$queryRaw<IJournalRow[]>`${rows}
          SELECT r."entryId", r."lineNo", r."accountId", r."debit", r."credit", r."lineDescription",
            r."contraTexts", r."payrollMasked", e."entryNumber", e."postingDate", e."documentNumber",
            e."documentDate", e."description" AS "entryDescription", e."postedAt",
            e."needsMisaReexport", e."missingAttachment"
          FROM "rows" r JOIN "entries" e ON e."id" = r."entryId"
          ORDER BY e."postingDate", e."entryNumberSeq", r."lineNo"
          LIMIT ${GENERAL_JOURNAL_PAGE_SIZE} OFFSET ${offset}`,
        this.prisma.$queryRaw<ITotalsRow[]>`${rows}
          SELECT COUNT(*)::int AS "total", COALESCE(SUM("debit"), 0) AS "totalDebit",
            COALESCE(SUM("credit"), 0) AS "totalCredit"
          FROM "rows"`,
        // FIN-02 QT-89 m: of the whole company, the cancelled entries too.
        this.prisma.journalEntry.count({ where: { companyId, needsMisaReexport: true } }),
        this.prisma.journalEntry.findFirst({
          where: { companyId, status: { in: [...ON_BOOK_ENTRY_STATUSES] } },
          select: { id: true },
        }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const accounts = await this.prisma.account.findMany({
      where: { id: { in: [...new Set(pageRows.map(({ accountId }) => accountId))] } },
      select: { id: true, code: true, name: true },
    });
    const accountOf = new Map(accounts.map((account) => [account.id, account]));
    const items = pageRows.flatMap((row) => {
      const account = accountOf.get(row.accountId);
      return account === undefined ? [] : [toJournalLine(row, account)];
    });
    const total = totals[0];
    return new GeneralJournalPage(
      new PaginatedResult(items, total?.total ?? 0, {
        page: query.page,
        limit: GENERAL_JOURNAL_PAGE_SIZE,
      }),
      {
        range,
        totalDebit: total?.totalDebit.toNumber() ?? 0,
        totalCredit: total?.totalCredit.toNumber() ?? 0,
        needsMisaReexportCount,
        companyHasEntries: onBookEntry !== null,
        canExportMisa: canExportMisa(access),
      },
    );
  }

  private async resolveRange(
    companyId: string,
    query: IGeneralJournalQuery,
    today: string,
  ): Promise<IDayRange> {
    const ask = readRangeAsk(query);
    switch (ask.kind) {
      case 'invalid':
        throw journalEntryErrors.rejected(ask.reason);
      case 'days':
        return ask.range;
      case 'period': {
        const period = await this.prisma.accountingPeriod.findFirst({
          where: { id: ask.periodId, companyId },
          select: { startDate: true, endDate: true },
        });
        if (period === null) {
          throw journalEntryErrors.rejected('periodId: no such period at the working company');
        }
        return { from: fromDateColumn(period.startDate), to: fromDateColumn(period.endDate) };
      }
      case 'current':
        return this.findCurrentRange(companyId, today);
    }
  }

  /** The period the "Kế toán" page opens on (`pickCurrentPeriodId`), else the month of today. */
  private async findCurrentRange(companyId: string, today: string): Promise<IDayRange> {
    const rows = await this.prisma.accountingPeriod.findMany({
      where: { companyId, isPreLocked: false },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        status: true,
        fiscalYear: { select: { year: true } },
      },
    });
    const periods = rows.map(({ id, startDate, endDate, status, fiscalYear }) => ({
      id,
      fiscalYear: fiscalYear.year,
      startDate: fromDateColumn(startDate),
      endDate: fromDateColumn(endDate),
      isLocked: status === LockStatus.LOCKED,
    }));
    const currentId = pickCurrentPeriodId(periods, today);
    const current = periods.find(({ id }) => id === currentId);
    return current === undefined
      ? monthOf(today)
      : { from: current.startDate, to: current.endDate };
  }

  private async readCatalogFacts(companyId: string): Promise<ICatalogFacts> {
    const [payrollAccounts, payrollItems, voucherTypes, sensitiveAccounts] = await Promise.all([
      this.prisma.account.findMany({
        where: { AND: [visibleAt(companyId), { code: { startsWith: PAYABLE_TO_EMPLOYEES } }] },
        select: { id: true },
      }),
      this.prisma.expenseItem.findMany({
        where: { code: PAYROLL_EXPENSE_ITEM_CODE },
        select: { id: true },
      }),
      this.prisma.voucherType.findMany({
        select: {
          id: true,
          attachmentRules: {
            where: { OR: [{ companyId: null }, { companyId }] },
            select: { companyId: true, attachmentRequired: true },
          },
        },
      }),
      this.prisma.account.findMany({
        where: {
          AND: [visibleAt(companyId), { manualControlLevel: EManualEntryControl.Sensitive }],
        },
        select: { id: true },
      }),
    ]);
    const ids = (rows: readonly { id: string }[]): string[] => rows.map(({ id }) => id);
    return {
      payrollAccountIds: ids(payrollAccounts),
      payrollItemIds: ids(payrollItems),
      fileAskingTypeIds: ids(
        voucherTypes.filter(({ attachmentRules }) => isAttachmentRequired(attachmentRules)),
      ),
      sensitiveAccountIds: ids(sensitiveAccounts),
    };
  }
}

/** Catalogue 0 (M-13): the file holds the whole books, payroll included; nothing can be hidden. */
const canExportMisa = (access: IJournalAccess): boolean =>
  hasPermission(access.held, EAuditModule.Fin02, EPermissionAction.Export) &&
  holdsJournalCell(access, EPermissionAction.View) &&
  seesPayroll(access);

const toJournalLine = (
  row: IJournalRow,
  account: { id: string; code: string; name: string },
): IGeneralJournalLine => ({
  entryId: row.entryId,
  entryNumber: row.entryNumber,
  lineNo: row.lineNo,
  postingDate: fromDateColumn(row.postingDate),
  documentNumber: row.documentNumber,
  documentDate: fromDateColumn(row.documentDate),
  description: row.payrollMasked ? null : (row.lineDescription ?? row.entryDescription),
  account: { id: account.id, code: account.code, name: account.name },
  contraAccountText: mergeContraAccountTexts(row.contraTexts),
  debit: row.debit.toNumber(),
  credit: row.credit.toNumber(),
  postedAt: row.postedAt.toISOString(),
  missingAttachment: row.missingAttachment,
  needsMisaReexport: row.needsMisaReexport,
  payrollMasked: row.payrollMasked,
});
