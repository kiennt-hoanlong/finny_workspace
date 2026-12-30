import {
  CASH_FLOW_INDICATOR_FILTERS,
  CASH_FLOW_LINES_PAGE_SIZE,
  ECashFlowClassification,
  EJournalEntryStatus,
  ICashFlowLineDetail,
  ICashFlowLineListMeta,
  ICashFlowLineListQuery,
  ICashFlowLineView,
  ICashFlowUnclassified,
  ICashFlowUnclassifiedPeriod,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { cashFlowLineErrors } from './cash-flow-line.errors';
import {
  CASH_FLOW_LINE_DETAIL_SELECT,
  CASH_FLOW_LINE_VIEW_SELECT,
  CASH_FLOW_PART_SELECT,
  ICashFlowViewOptions,
  TCashFlowLineViewRow,
  toCashFlowLineDetail,
  toCashFlowLineView,
  toCashFlowPeriod,
} from './cash-flow-line.view';
import { CashFlowMirrorService } from './cash-flow-mirror.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';

/** "Chỉ có dòng tiền của bút toán đã lên sổ" (G6 mục 8): a cancelled entry left the books. */
const IN_BOOKS: EJournalEntryStatus[] = [EJournalEntryStatus.Posted, EJournalEntryStatus.Reversed];

/** Route 6.5 also opens from the page of a cancelled entry; a draft has no cash line to show. */
const NUMBERED: EJournalEntryStatus[] = [...IN_BOOKS, EJournalEntryStatus.Cancelled];

/** The order of the general journal (QT-38), then the lines of each entry. */
const LIST_ORDER: Prisma.CashFlowLineOrderByWithRelationInput[] = [
  { journalEntry: { postingDate: 'asc' } },
  { journalEntry: { entryNumberSeq: 'asc' } },
  { journalLine: { lineNo: 'asc' } },
  { groupNo: 'asc' },
  { partNo: 'asc' },
];

/** Route 6.1: a page, with what its periods still have to classify (chốt 6b A8). */
export class CashFlowLinePage extends PaginatedResult<ICashFlowLineView> {
  declare readonly meta: ICashFlowLineListMeta;

  constructor(
    items: ICashFlowLineView[],
    total: number,
    page: number,
    periods: readonly ICashFlowUnclassifiedPeriod[],
  ) {
    super(items, total, { page, limit: CASH_FLOW_LINES_PAGE_SIZE });
    this.meta = {
      ...this.meta,
      unclassified: periods.reduce<ICashFlowUnclassified>(
        (sum, { count, amount }) => ({ count: sum.count + count, amount: sum.amount + amount }),
        { count: 0, amount: 0 },
      ),
      // "Kỳ đang mở còn dòng Chưa phân loại": a locked one has nothing left to choose.
      unclassifiedByPeriod: periods.filter(({ period }) => !period.isLocked),
    };
  }
}

const isIndicatorFilter = (value: string): value is (typeof CASH_FLOW_INDICATOR_FILTERS)[number] =>
  CASH_FLOW_INDICATOR_FILTERS.some((filter) => filter === value);

/** Chốt 6b A7: an indicator, or the lines without one ("Chưa phân loại", "Không tính"). */
const indicatorWhere = (indicator: string | undefined): Prisma.CashFlowLineWhereInput => {
  if (indicator === undefined) {
    return {};
  }
  return isIndicatorFilter(indicator)
    ? { classification: indicator }
    : { classification: ECashFlowClassification.Classified, indicatorId: indicator };
};

/** Routes 6.1 and 6.5, and the rows the writes of G6 answer with. */
@Injectable()
export class CashFlowLineReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly mirrors: CashFlowMirrorService,
  ) {}

  /** Route 6.1: the cash lines of the entries in the books, of one period or more. */
  async list(user: IAuthUser, query: ICashFlowLineListQuery): Promise<CashFlowLinePage> {
    const companyId = workingCompanyOf(user);
    const page = query.page ?? 1;
    const where: Prisma.CashFlowLineWhereInput = {
      AND: [
        {
          companyId,
          journalEntry: { periodId: { in: query.periodId }, status: { in: IN_BOOKS } },
        },
        indicatorWhere(query.indicator),
        query.source === undefined ? {} : { source: query.source },
        query.cashSourceId === undefined
          ? {}
          : { journalLine: { fundSourceId: query.cashSourceId } },
        query.internal === true ? { contraPartner: { internalCompanyId: { not: null } } } : {},
      ],
    };
    const [rows, total, periods] = await Promise.all([
      this.prisma.cashFlowLine.findMany({
        where,
        orderBy: LIST_ORDER,
        skip: (page - 1) * CASH_FLOW_LINES_PAGE_SIZE,
        take: CASH_FLOW_LINES_PAGE_SIZE,
        select: CASH_FLOW_LINE_VIEW_SELECT,
      }),
      this.prisma.cashFlowLine.count({ where }),
      // The yellow callouts count whole periods, whatever the other filters (chốt 6b A8).
      this.readUnclassified(companyId, query.periodId),
    ]);
    return new CashFlowLinePage(await this.toViews(user, rows), total, page, periods);
  }

  /** Route 6.5 (chốt 6b A5): read each time the box "Sửa chỉ tiêu" opens. */
  async readDetail(user: IAuthUser, id: string): Promise<ICashFlowLineDetail> {
    const companyId = workingCompanyOf(user);
    const row = await this.prisma.cashFlowLine.findFirst({
      where: { id, companyId, journalEntry: { status: { in: NUMBERED } } },
      select: CASH_FLOW_LINE_DETAIL_SELECT,
    });
    if (row === null) {
      throw cashFlowLineErrors.notFound();
    }
    const [options, parts] = await Promise.all([
      this.readOptions(user, [row]),
      this.prisma.cashFlowLine.findMany({
        where: { journalLineId: row.journalLineId, groupNo: row.groupNo },
        orderBy: { partNo: 'asc' },
        select: CASH_FLOW_PART_SELECT,
      }),
    ]);
    return toCashFlowLineDetail(row, parts, options);
  }

  /** The rows a write just changed, in the order of `ids`, as the caller reads them. */
  async readViews(user: IAuthUser, ids: readonly string[]): Promise<ICashFlowLineView[]> {
    const rows = await this.prisma.cashFlowLine.findMany({
      where: { companyId: workingCompanyOf(user), id: { in: [...ids] } },
      select: CASH_FLOW_LINE_VIEW_SELECT,
    });
    const byId = new Map((await this.toViews(user, rows)).map((view) => [view.id, view]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  /** The lines "Chưa phân loại" of each period that has any, oldest first. */
  private async readUnclassified(
    companyId: string,
    periodIds: readonly string[],
  ): Promise<ICashFlowUnclassifiedPeriod[]> {
    const sums = await this.prisma.$queryRaw<(ICashFlowUnclassified & { periodId: string })[]>`
      SELECT e."periodId", count(*)::integer AS "count",
        SUM(l."amount")::double precision AS "amount"
      FROM "cash_flow_lines" l
      JOIN "journal_entries" e ON e."id" = l."journalEntryId"
      WHERE l."companyId" = ${companyId}
        AND l."classification" = ${ECashFlowClassification.Unclassified}::"CashFlowClassification"
        AND e."periodId" = ANY(${[...periodIds]}::text[])
        AND e."status"::text = ANY(${IN_BOOKS}::text[])
      GROUP BY e."periodId"`;
    const sumByPeriod = new Map(sums.map((sum) => [sum.periodId, sum]));
    const periods = await this.prisma.accountingPeriod.findMany({
      where: { companyId, id: { in: [...sumByPeriod.keys()] } },
      orderBy: { startDate: 'asc' },
      select: { id: true, startDate: true, endDate: true, status: true },
    });
    return periods.flatMap((period) => {
      const sum = sumByPeriod.get(period.id);
      return sum === undefined
        ? []
        : [{ period: toCashFlowPeriod(period), count: sum.count, amount: sum.amount }];
    });
  }

  private async toViews(
    user: IAuthUser,
    rows: readonly TCashFlowLineViewRow[],
  ): Promise<ICashFlowLineView[]> {
    const options = await this.readOptions(user, rows);
    return rows.map((row) => toCashFlowLineView(row, options));
  }

  private async readOptions(
    user: IAuthUser,
    rows: readonly TCashFlowLineViewRow[],
  ): Promise<ICashFlowViewOptions> {
    const [access, ownLines] = await Promise.all([
      this.access.read(user.id, workingCompanyOf(user)),
      this.mirrors.findOwnLines(
        this.prisma,
        rows.map(({ journalEntry }) => journalEntry),
      ),
    ]);
    return { canSeePayroll: seesPayroll(access), ownLines };
  }
}
