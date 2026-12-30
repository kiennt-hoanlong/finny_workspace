import {
  EJournalEntryOrigin,
  EJournalEntryStatus,
  GENERAL_JOURNAL_PAGE_SIZE,
  ICancelledEntryPrintRow,
  IJournalEntryListItem,
  IJournalEntryListQuery,
  OFF_BOOK_ENTRY_STATUSES,
  TOffBookEntryStatus,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { fromDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { maskEntryDescription, PAY_ORIGIN_SELECT, payOriginOf } from './journal-payroll.rules';
import { entrySearchSql } from './journal-search.sql';

const USER_REF = { select: { id: true, name: true } } as const;

const LIST_ITEM_SELECT = {
  id: true,
  status: true,
  ...PAY_ORIGIN_SELECT,
  entryNumber: true,
  postingDate: true,
  documentNumber: true,
  expectedDocumentNumber: true,
  description: true,
  totalAmount: true,
  cancelledBy: USER_REF,
  cancelledAt: true,
  cancelReason: true,
  needsMisaReexport: true,
} satisfies Prisma.JournalEntrySelect;

type TListItemRow = Prisma.JournalEntryGetPayload<{ select: typeof LIST_ITEM_SELECT }>;

/**
 * UC 4.7 bước 10: the drafts, which have no number, on top and the newest posting date first, then
 * the cancelled entries by number. Of the two statuses of this list only a cancelled entry has a
 * number (CHECK journal_entries_status_check), and Postgres orders an enum as it was declared, DRAFT
 * first and CANCELLED last. A number counts within its fiscal year.
 */
const LIST_ORDER: Prisma.JournalEntryOrderByWithRelationInput[] = [
  { status: 'asc' },
  { fiscalYear: { startDate: 'desc' } },
  { entryNumberSeq: 'asc' },
  { postingDate: 'desc' },
  { createdAt: 'desc' },
  { id: 'asc' },
];

const toOffBookStatus = (status: string): TOffBookEntryStatus | undefined =>
  OFF_BOOK_ENTRY_STATUSES.find((offBook) => offBook === status);

/**
 * Route 4.2 (UC 4.7 bước 10): the tab "Bút toán nháp và đã hủy", the entries of the working company
 * that are not in the books. Whoever may not see pay reads an entry of a payroll import without its
 * description when that names the employee (QT-59 d).
 */
@Injectable()
export class JournalEntryListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
  ) {}

  async list(
    user: IAuthUser,
    query: IJournalEntryListQuery & { page: number },
  ): Promise<PaginatedResult<IJournalEntryListItem>> {
    const companyId = workingCompanyOf(user);
    const canSeePayroll = seesPayroll(await this.access.read(user.id, companyId));
    const statuses = query.status === undefined ? [...OFF_BOOK_ENTRY_STATUSES] : [query.status];
    const words = query.q ?? '';
    const where: Prisma.JournalEntryWhereInput = {
      companyId,
      status: { in: statuses },
      ...(query.fiscalYear === undefined ? {} : { fiscalYear: { is: { year: query.fiscalYear } } }),
      ...(query.periodId === undefined ? {} : { periodId: query.periodId }),
      ...(words === ''
        ? {}
        : { id: { in: await this.search(companyId, statuses, words, canSeePayroll) } }),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.journalEntry.count({ where }),
      this.prisma.journalEntry.findMany({
        where,
        orderBy: LIST_ORDER,
        skip: (query.page - 1) * GENERAL_JOURNAL_PAGE_SIZE,
        take: GENERAL_JOURNAL_PAGE_SIZE,
        select: LIST_ITEM_SELECT,
      }),
    ]);
    return new PaginatedResult(
      rows.flatMap((row) => toListItem(row, canSeePayroll)),
      total,
      { page: query.page, limit: GENERAL_JOURNAL_PAGE_SIZE },
    );
  }

  /**
   * The cancelled entries of a fiscal year in the order of the tab, for their print (bước 10), or
   * the first `limit` of them.
   */
  async readCancelled(
    user: IAuthUser,
    fiscalYear: number,
    limit: number,
  ): Promise<ICancelledEntryPrintRow[]> {
    const companyId = workingCompanyOf(user);
    const canSeePayroll = seesPayroll(await this.access.read(user.id, companyId));
    const rows = await this.prisma.journalEntry.findMany({
      where: {
        companyId,
        status: EJournalEntryStatus.Cancelled,
        fiscalYear: { is: { year: fiscalYear } },
      },
      orderBy: LIST_ORDER,
      take: limit,
      select: { ...LIST_ITEM_SELECT, documentType: { select: { name: true } } },
    });
    return rows.flatMap(({ documentType, ...row }) =>
      toListItem(row, canSeePayroll).map((entry) => ({
        id: entry.id,
        entryNumber: entry.entryNumber,
        postingDate: entry.postingDate,
        documentTypeName: documentType?.name ?? null,
        documentNumber: entry.documentNumber,
        description: entry.description,
        totalAmount: entry.totalAmount,
        cancelledBy: entry.cancelledBy,
        cancelledAt: entry.cancelledAt,
        cancelReason: entry.cancelReason,
      })),
    );
  }

  /** The entries the words find among those of the list: few, the books are not among them. */
  private async search(
    companyId: string,
    statuses: readonly TOffBookEntryStatus[],
    words: string,
    canSeePayroll: boolean,
  ): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT e."id" FROM "journal_entries" e
      WHERE e."companyId" = ${companyId}
        AND e."status"::text = ANY(${statuses})
        AND ${entrySearchSql({ words, canSeePayroll, withExpectedNumber: true })}`;
    return rows.map(({ id }) => id);
  }
}

const toListItem = (row: TListItemRow, canSeePayroll: boolean): IJournalEntryListItem[] => {
  const status = toOffBookStatus(row.status);
  if (status === undefined) {
    return [];
  }
  const origin = payOriginOf(row);
  return [
    {
      id: row.id,
      status,
      entryNumber: row.entryNumber,
      postingDate: fromDateColumn(row.postingDate),
      documentNumber: row.documentNumber,
      expectedDocumentNumber: row.expectedDocumentNumber,
      description: maskEntryDescription(
        { origin, description: row.description },
        { canSeePayroll },
      ),
      totalAmount: row.totalAmount.toNumber(),
      cancelledBy:
        row.cancelledBy === null ? null : { id: row.cancelledBy.id, name: row.cancelledBy.name },
      cancelledAt: row.cancelledAt?.toISOString() ?? null,
      cancelReason: row.cancelReason,
      needsMisaReexport: row.needsMisaReexport,
      payrollMasked: origin === EJournalEntryOrigin.PayrollImport && !canSeePayroll,
    },
  ];
};
