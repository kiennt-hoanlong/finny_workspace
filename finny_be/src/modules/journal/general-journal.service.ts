import {
  EBooksVersion,
  EJournalEntryOrigin,
  EManualEntryControl,
  EExchangeRateType,
  EMisaEntryState,
  GENERAL_JOURNAL_PAGE_SIZE,
  IGeneralJournalLine,
  IGeneralJournalMeta,
  IGeneralJournalQuery,
  ON_BOOK_ENTRY_STATUSES,
  TGeneralJournalPrintInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { LockStatus, Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { collectSubtree } from '../../common/rules/tree';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { visibleAt } from '../accounts/account.view';
import { pickCurrentPeriodId } from './accounting-overview.rules';
import { IDayRange, mergeContraAccountTexts, monthOf, readRangeAsk } from './general-journal.rules';
import {
  canExportMisa,
  IJournalAccess,
  JournalAccessService,
  seesPayroll,
} from './journal-access.service';
import { ORIGINS_WITH_IMPORT_FILE } from './journal-attachment.rules';
import { journalEntryErrors } from './journal-entry.errors';
import { PAYABLE_TO_EMPLOYEES } from './journal-payroll.rules';
import { PAY_ORIGIN } from './journal-payroll.sql';
import { entrySearchSql } from './journal-search.sql';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';
import { LedgerScopeService } from './ledger-scope.service';
import { composeMisaStanding, IMisaMarks, MARK_OF_LABEL } from './misa-version.rules';
import { booksSqlOf, hasRowSql, IBooksTable } from './misa-version.sql';
import { IPartnerMergeView, PartnerMergeScopeService } from './partner-merge-scope.service';

type TMetaExtra = Omit<IGeneralJournalMeta, 'page' | 'limit' | 'total' | 'totalPages'>;

/** A page of the journal: its `meta` carries the totals and the marks of the page. */
export class GeneralJournalPage extends PaginatedResult<IGeneralJournalLine> {
  override readonly meta: IGeneralJournalMeta;

  constructor(page: PaginatedResult<IGeneralJournalLine>, extra: TMetaExtra) {
    super(page.items, page.meta.total, page.meta);
    this.meta = { ...page.meta, ...extra };
  }
}

/** The journal without its pages. */
export interface IWholeJournal {
  range: IDayRange;
  /** A period of these days is not locked. */
  hasOpenPeriod: boolean;
  lines: IGeneralJournalLine[];
  totalDebit: number;
  totalCredit: number;
  /** As in `IGeneralJournalMeta`. */
  includesHiddenPay: boolean;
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
  /** QT-68: the accounts on which an entry made by hand needs a file. */
  sensitiveAccountIds: string[];
}

/** Whose lines the filters by an account and by a partner keep; left out: those of every one. */
interface IFilteredIds {
  /** The account with those below it, as in its ledger (QT-34). */
  accountIds?: string[];
  /** The partner with those counted under it on these days (QT-37). */
  partnerIds?: string[];
}

/** Everything the query filters by, checked. */
interface IJournalScope extends ICatalogFacts, IFilteredIds {
  companyId: string;
  range: IDayRange;
  query: TGeneralJournalPrintInput;
  canSeePayroll: boolean;
}

/** A row of the page as the query gives it. */
interface IJournalRow extends IMisaMarks {
  entryId: string;
  lineNo: number;
  lineId: string;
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
  missingAttachment: boolean;
}

interface ITotalsRow {
  total: number;
  totalDebit: Prisma.Decimal;
  totalCredit: Prisma.Decimal;
  /** Some rows are pay lines the caller may not see, whoever they are of. */
  holdsHiddenPay: boolean;
}

/** The filter by employee leaves those rows in (`rowsSql`): what it keeps is then not of one person. */
const includesHiddenPay = (
  { employeeId }: TGeneralJournalPrintInput,
  total: ITotalsRow | undefined,
): boolean => employeeId !== undefined && total?.holdsHiddenPay === true;

const { PayrollImport, Manual } = EJournalEntryOrigin;

/** The lines, their totals and what else a reading says are of the same moment. */
const ONE_SNAPSHOT = { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead };

const isOfMisaVersion = ({ version }: TGeneralJournalPrintInput): boolean =>
  version === EBooksVersion.Misa;

/**
 * The rows of the journal as one SQL text: the entries of the version asked for, kept by the
 * filters, with their "Thiếu tệp" mark (QT-11 e, `findMissingAttachmentReasons` in SQL), their
 * lines, and the lines a caller who may not see pay reads added up per entry, account and side
 * (QT-59 d, `maskPayrollLines` in SQL): the page is cut after that, so every page and the totals
 * tell the same story. Only the tables of FIN-13.
 */
const rowsSql = ({
  companyId,
  range,
  query,
  canSeePayroll,
  accountIds,
  partnerIds,
  ...facts
}: IJournalScope): Prisma.Sql => {
  const books = booksSqlOf(query.version);
  // The MISA version holds what is on the books, and a cancelled entry edited there (UC 4.20).
  const onBook = query.version === EBooksVersion.Misa ? undefined : [...ON_BOOK_ENTRY_STATUSES];
  const statuses = query.status === undefined ? onBook : [query.status];
  const words = query.q ?? '';
  const and = (condition: boolean, sql: Prisma.Sql): Prisma.Sql =>
    condition ? Prisma.sql`AND ${sql}` : Prisma.empty;
  const linesOf = ({ name, counts }: IBooksTable): Prisma.Sql => Prisma.sql`
      SELECT x."journalEntryId", x."lineNo", x."id" AS "lineId", x."accountId", x."debit",
        x."credit", x."description", x."contraAccountText", x."employeeId",
        (NOT ${canSeePayroll}::boolean AND (e."payOrigin" = ${PayrollImport}::"JournalEntryOrigin"
          OR x."accountId" = ANY(${facts.payrollAccountIds})
          OR COALESCE(x."expenseItemId" = ANY(${facts.payrollItemIds}), false))) AS "masked"
      FROM ${name} x JOIN "entries" e ON e."id" = x."journalEntryId"
      WHERE ${counts}
        ${and(accountIds !== undefined, Prisma.sql`x."accountId" = ANY(${accountIds})`)}
        ${and(partnerIds !== undefined, Prisma.sql`x."partnerId" = ANY(${partnerIds})`)}`;
  return Prisma.sql`
    WITH "scoped" AS (
      SELECT e."id", e."entryNumber", e."entryNumberSeq", e."postingDate", e."documentNumber",
        e."documentDate", e."description", e."postedAt", e."needsMisaReexport",
        ${PAY_ORIGIN} AS "payOrigin",
        e."isClosed", e."isLeftOpen", e."isEdited", e."isOriginalChanged",
        (NOT ${hasRowSql(books.files)}
          AND NOT e."origin"::text = ANY(${[...ORIGINS_WITH_IMPORT_FILE]})
          -- The rule of the company first, else the shared one; on from its day (FIN-02 QT-46).
          AND (COALESCE((
              SELECT r."attachmentRequired" AND (r."requiredSince" IS NULL
                OR e."documentDate" IS NULL OR e."documentDate" >= r."requiredSince")
              FROM "voucher_attachment_rules" r
              WHERE r."voucherTypeId" = e."documentTypeId"
                AND (r."companyId" = e."companyId" OR r."companyId" IS NULL)
              ORDER BY r."companyId" NULLS LAST
              LIMIT 1), false)
            OR (e."origin" = ${Manual}::"JournalEntryOrigin"
              AND ${hasRowSql(books.lines, Prisma.sql`x."accountId" = ANY(${facts.sensitiveAccountIds})`)})
            OR ${hasRowSql(books.lines, Prisma.sql`x."rateType" = ${EExchangeRateType.Contract}::"ExchangeRateType"`)})
        ) AS "missingAttachment"
      FROM ${books.entries} e
      WHERE e."companyId" = ${companyId}
        AND e."postingDate" BETWEEN ${toDateColumn(range.from)} AND ${toDateColumn(range.to)}
        ${and(statuses !== undefined, Prisma.sql`e."status"::text = ANY(${statuses})`)}
        ${and(query.kind !== undefined, Prisma.sql`e."kind"::text = ${query.kind}`)}
        ${and(query.documentTypeId !== undefined, Prisma.sql`e."documentTypeId" = ${query.documentTypeId}`)}
        ${and(query.createdById !== undefined, Prisma.sql`e."createdById" = ${query.createdById}`)}
        ${and(query.needsMisaReexport === true, Prisma.sql`e."needsMisaReexport"`)}
        ${and(query.misaState !== undefined, Prisma.sql`e."isClosed" = ${query.misaState === EMisaEntryState.Closed}`)}
        ${query.misaLabel === undefined ? Prisma.empty : Prisma.raw(`AND e."${MARK_OF_LABEL[query.misaLabel]}"`)}
        ${and(words !== '', entrySearchSql({ words, canSeePayroll, withExpectedNumber: false }))}
    ),
    "entries" AS (
      SELECT * FROM "scoped"
      ${query.missingAttachment === true ? Prisma.sql`WHERE "missingAttachment"` : Prisma.empty}
    ),
    "lines" AS (${Prisma.join(books.lines.map(linesOf), ' UNION ALL ')}
    ),
    "rows" AS (
      SELECT "journalEntryId" AS "entryId", "lineNo", "lineId", "accountId", "debit", "credit",
        "description" AS "lineDescription", ARRAY["contraAccountText"] AS "contraTexts",
        FALSE AS "payrollMasked"
      FROM "lines"
      WHERE NOT "masked"
        ${and(query.employeeId !== undefined, Prisma.sql`"employeeId" = ${query.employeeId}`)}
      UNION ALL
      SELECT "journalEntryId", MIN("lineNo"), (array_agg("lineId" ORDER BY "lineNo"))[1],
        "accountId", SUM("debit"), SUM("credit"), NULL,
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
    private readonly ledgerScope: LedgerScopeService,
    private readonly partners: PartnerMergeScopeService,
  ) {}

  async read(
    user: IAuthUser,
    query: IGeneralJournalQuery & { page: number },
    now = new Date(),
  ): Promise<GeneralJournalPage> {
    const { access, scope } = await this.resolveScope(user, query, now);
    const { companyId, range } = scope;
    const isMisa = isOfMisaVersion(query);
    const offset = (query.page - 1) * GENERAL_JOURNAL_PAGE_SIZE;
    const [rows, totals, needsMisaReexportCount, onBookEntry] = await this.prisma.$transaction(
      [
        this.selectRows(scope, { limit: GENERAL_JOURNAL_PAGE_SIZE, offset }),
        this.selectTotals(scope),
        // FIN-02 QT-89 m: of the whole company, the cancelled entries too.
        this.prisma.journalEntry.count({ where: { companyId, needsMisaReexport: true } }),
        this.prisma.journalEntry.findFirst({
          where: {
            companyId,
            OR: [
              { status: { in: [...ON_BOOK_ENTRY_STATUSES] } },
              ...(isMisa ? [{ misaVersion: { isEdited: true } }] : []),
            ],
          },
          select: { id: true },
        }),
      ],
      ONE_SNAPSHOT,
    );
    const total = totals[0];
    return new GeneralJournalPage(
      new PaginatedResult(await this.toLines(rows, isMisa), total?.total ?? 0, {
        page: query.page,
        limit: GENERAL_JOURNAL_PAGE_SIZE,
      }),
      {
        range,
        totalDebit: total?.totalDebit.toNumber() ?? 0,
        totalCredit: total?.totalCredit.toNumber() ?? 0,
        includesHiddenPay: includesHiddenPay(query, total),
        needsMisaReexportCount,
        companyHasEntries: onBookEntry !== null,
        canExportMisa: canExportMisa(access),
      },
    );
  }

  /** Every line the filters keep, for a print (bước 7), or the first `limit` of them. */
  async readWhole(
    user: IAuthUser,
    query: TGeneralJournalPrintInput,
    limit: number,
    now = new Date(),
  ): Promise<IWholeJournal> {
    const { scope } = await this.resolveScope(user, query, now);
    const { companyId, range } = scope;
    const [rows, totals, openPeriod] = await this.prisma.$transaction(
      [
        this.selectRows(scope, { limit, offset: 0 }),
        this.selectTotals(scope),
        // Read apart, a period locked since would pass lines that have changed since for final.
        this.prisma.accountingPeriod.findFirst({
          where: {
            companyId,
            status: LockStatus.OPEN,
            startDate: { lte: toDateColumn(range.to) },
            endDate: { gte: toDateColumn(range.from) },
          },
          select: { id: true },
        }),
      ],
      ONE_SNAPSHOT,
    );
    const total = totals[0];
    return {
      range,
      hasOpenPeriod: openPeriod !== null,
      lines: await this.toLines(rows, isOfMisaVersion(query)),
      totalDebit: total?.totalDebit.toNumber() ?? 0,
      totalCredit: total?.totalCredit.toNumber() ?? 0,
      includesHiddenPay: includesHiddenPay(query, total),
    };
  }

  private async resolveScope(
    user: IAuthUser,
    query: TGeneralJournalPrintInput,
    now: Date,
  ): Promise<{ access: IJournalAccess; scope: IJournalScope }> {
    const companyId = workingCompanyOf(user);
    const hasMisaFilter = query.misaState !== undefined || query.misaLabel !== undefined;
    if (hasMisaFilter && !isOfMisaVersion(query)) {
      throw journalEntryErrors.rejected('misaState, misaLabel: only with version=MISA');
    }
    const [access, range, facts] = await Promise.all([
      this.access.read(user.id, companyId),
      this.resolveRange(companyId, query, calendarDateOf(now)),
      this.readCatalogFacts(companyId),
    ]);
    const ids = await this.readFilteredIds(companyId, range, query);
    return {
      access,
      scope: { companyId, range, query, canSeePayroll: seesPayroll(access), ...facts, ...ids },
    };
  }

  /** An id the company does not have keeps no line. */
  private async readFilteredIds(
    companyId: string,
    range: IDayRange,
    { accountId, partnerId }: TGeneralJournalPrintInput,
  ): Promise<IFilteredIds> {
    const [accountIds, partnerIds] = await Promise.all([
      accountId === undefined ? undefined : this.readAccountIds(companyId, accountId),
      partnerId === undefined ? undefined : this.readPartnerIds({ companyId, ...range }, partnerId),
    ]);
    return { accountIds, partnerIds };
  }

  private async readAccountIds(companyId: string, accountId: string): Promise<string[]> {
    const chart = await this.ledgerScope.readChart(this.prisma, companyId);
    return [...collectSubtree(accountId, new Map(chart.map(({ id, parentId }) => [id, parentId])))];
  }

  private async readPartnerIds(view: IPartnerMergeView, partnerId: string): Promise<string[]> {
    const partners = await this.partners.read(this.prisma, view, [partnerId]);
    const counted = partners.countedOf(partnerId);
    return counted === null ? [] : partners.membersOf(counted.id);
  }

  /** The rows in the order of QT-38. */
  private selectRows(
    scope: IJournalScope,
    { limit, offset }: { limit: number; offset: number },
  ): Prisma.PrismaPromise<IJournalRow[]> {
    return this.prisma.$queryRaw<IJournalRow[]>`${rowsSql(scope)}
      SELECT r."entryId", r."lineNo", r."lineId", r."accountId", r."debit", r."credit",
        r."lineDescription", r."contraTexts", r."payrollMasked", e."entryNumber", e."postingDate",
        e."documentNumber",
        e."documentDate", e."description" AS "entryDescription", e."postedAt",
        e."needsMisaReexport", e."missingAttachment", e."isClosed", e."isLeftOpen",
        e."isEdited", e."isOriginalChanged"
      FROM "rows" r JOIN "entries" e ON e."id" = r."entryId"
      ORDER BY e."postingDate", e."entryNumberSeq", r."lineNo"
      LIMIT ${limit} OFFSET ${offset}`;
  }

  private selectTotals(scope: IJournalScope): Prisma.PrismaPromise<ITotalsRow[]> {
    return this.prisma.$queryRaw<ITotalsRow[]>`${rowsSql(scope)}
      SELECT COUNT(*)::int AS "total", COALESCE(SUM("debit"), 0) AS "totalDebit",
        COALESCE(SUM("credit"), 0) AS "totalCredit",
        COALESCE(BOOL_OR("payrollMasked"), false) AS "holdsHiddenPay"
      FROM "rows"`;
  }

  private async toLines(
    rows: readonly IJournalRow[],
    isMisa: boolean,
  ): Promise<IGeneralJournalLine[]> {
    const accounts = await this.prisma.account.findMany({
      where: { id: { in: [...new Set(rows.map(({ accountId }) => accountId))] } },
      select: { id: true, code: true, name: true },
    });
    const accountOf = new Map(accounts.map((account) => [account.id, account]));
    return rows.flatMap((row) => {
      const account = accountOf.get(row.accountId);
      return account === undefined ? [] : [toJournalLine(row, account, isMisa)];
    });
  }

  private async resolveRange(
    companyId: string,
    query: TGeneralJournalPrintInput,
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
    const [payrollAccounts, payrollItems, sensitiveAccounts] = await Promise.all([
      this.prisma.account.findMany({
        where: { AND: [visibleAt(companyId), { code: { startsWith: PAYABLE_TO_EMPLOYEES } }] },
        select: { id: true },
      }),
      this.prisma.expenseItem.findMany({
        where: { code: PAYROLL_EXPENSE_ITEM_CODE },
        select: { id: true },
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
      sensitiveAccountIds: ids(sensitiveAccounts),
    };
  }
}

const toJournalLine = (
  row: IJournalRow,
  account: { id: string; code: string; name: string },
  isMisa: boolean,
): IGeneralJournalLine => ({
  entryId: row.entryId,
  entryNumber: row.entryNumber,
  lineNo: row.lineNo,
  lineId: row.lineId,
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
  misa: isMisa ? composeMisaStanding(row) : null,
});
