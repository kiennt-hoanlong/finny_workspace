import {
  ADMIN_LIST_PAGE_SIZE,
  IEntryImport,
  IEntryImportDetail,
  IEntryImportListEntry,
  IEntryImportMergeTarget,
  IEntryImportPageQuery,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { findPayrollIds, PAYROLL_LINE_WHERE } from './entry-import-known';
import { EntryImportPayrollService } from './entry-import-payroll.service';
import { readMergedDocuments, readSkippedDocuments } from './entry-import-saved.rules';
import { EntryImportStateService } from './entry-import-state.service';
import { IEntryImportCounts } from './entry-import-status.rules';
import { entryImportErrors } from './entry-import.errors';
import {
  countEntries,
  ENTRY_IMPORT_DETAIL_SELECT,
  ENTRY_IMPORT_ENTRY_SELECT,
  ENTRY_IMPORT_SELECT,
  MERGE_TARGET_SELECT,
  NO_ENTRIES,
  toEntryImport,
  toEntryImportDetail,
  toEntryImportListEntry,
} from './entry-import.view';
import { JournalAccessService, seesPayroll } from './journal-access.service';

const pageOf = (page: number) => ({
  skip: (page - 1) * ADMIN_LIST_PAGE_SIZE,
  take: ADMIN_LIST_PAGE_SIZE,
});

/** "Bút toán nhập bù": the imports of the working company, and the page of each (UC 4.17). */
@Injectable()
export class EntryImportReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly payroll: EntryImportPayrollService,
    private readonly state: EntryImportStateService,
  ) {}

  /** Newest first, those cancelled too. */
  async list(
    user: IAuthUser,
    { page = 1 }: IEntryImportPageQuery,
  ): Promise<PaginatedResult<IEntryImport>> {
    const companyId = workingCompanyOf(user);
    const [rows, total] = await Promise.all([
      this.prisma.entryImport.findMany({
        where: { companyId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...pageOf(page),
        select: ENTRY_IMPORT_SELECT,
      }),
      this.prisma.entryImport.count({ where: { companyId } }),
    ]);
    const counts = await this.countEntries(rows.map(({ id }) => id));
    return new PaginatedResult(
      rows.map((row) => toEntryImport(row, counts.get(row.id) ?? NO_ENTRIES)),
      total,
      { page, limit: ADMIN_LIST_PAGE_SIZE },
    );
  }

  /** The import as its list has it. */
  async readView(user: IAuthUser, id: string): Promise<IEntryImport> {
    const row = await this.prisma.entryImport.findFirst({
      where: { id, companyId: workingCompanyOf(user) },
      select: ENTRY_IMPORT_SELECT,
    });
    if (row === null) {
      throw entryImportErrors.notFound();
    }
    const counts = await this.countEntries([id]);
    return toEntryImport(row, counts.get(id) ?? NO_ENTRIES);
  }

  async assertFound(companyId: string, id: string): Promise<void> {
    if ((await this.prisma.entryImport.count({ where: { id, companyId } })) === 0) {
      throw entryImportErrors.notFound();
    }
  }

  async readDetail(user: IAuthUser, id: string): Promise<IEntryImportDetail> {
    const companyId = workingCompanyOf(user);
    const row = await this.prisma.entryImport.findFirst({
      where: { id, companyId },
      select: ENTRY_IMPORT_DETAIL_SELECT,
    });
    if (row === null) {
      throw entryImportErrors.notFound();
    }
    const documents = [
      ...readSkippedDocuments(row.skippedDocuments),
      ...readMergedDocuments(row.mergedDocuments),
    ];
    const [counts, totals, hasPayLine, targets, hasPayrollImport, lastPosting, canSeePayroll] =
      await Promise.all([
        this.countEntries([id]),
        this.prisma.journalEntry.aggregate({
          where: { entryImportId: id },
          _sum: { totalAmount: true },
        }),
        this.hasPayLine(id),
        this.findTargets(
          companyId,
          readMergedDocuments(row.mergedDocuments).map(({ journalEntryId }) => journalEntryId),
        ),
        this.payroll.hasPayrollImport(this.prisma, companyId, id),
        row.lastPostedAt === null ? null : this.state.findLastPosting(this.prisma, companyId, id),
        this.canSeePayroll(user, companyId),
      ]);
    return toEntryImportDetail(
      row,
      {
        counts: counts.get(id) ?? NO_ENTRIES,
        totalAmount: totals._sum.totalAmount?.toNumber() ?? 0,
        hasPay: hasPayLine || documents.some(({ hasPay }) => hasPay),
        targets,
        hasPayrollImport,
        lastPosting,
      },
      { canSeePayroll },
    );
  }

  /** In the order of the file. */
  async listEntries(
    user: IAuthUser,
    id: string,
    { page = 1 }: IEntryImportPageQuery,
  ): Promise<PaginatedResult<IEntryImportListEntry>> {
    const companyId = workingCompanyOf(user);
    await this.assertFound(companyId, id);
    const where = { companyId, entryImportId: id };
    const [rows, total, canSeePayroll] = await Promise.all([
      this.prisma.journalEntry.findMany({
        where,
        orderBy: { entryImportRow: 'asc' },
        ...pageOf(page),
        select: ENTRY_IMPORT_ENTRY_SELECT,
      }),
      this.prisma.journalEntry.count({ where }),
      this.canSeePayroll(user, companyId),
    ]);
    const hiddenIds = canSeePayroll
      ? new Set<string>()
      : await findPayrollIds(
          this.prisma,
          rows.map((row) => row.id),
        );
    return new PaginatedResult(
      rows.map((row) => toEntryImportListEntry(row, hiddenIds.has(row.id))),
      total,
      { page, limit: ADMIN_LIST_PAGE_SIZE },
    );
  }

  private async canSeePayroll(user: IAuthUser, companyId: string): Promise<boolean> {
    return seesPayroll(await this.access.read(user.id, companyId));
  }

  private async countEntries(
    importIds: readonly string[],
  ): Promise<Map<string, IEntryImportCounts>> {
    const groups = await this.prisma.journalEntry.groupBy({
      by: ['entryImportId', 'status'],
      where: { entryImportId: { in: [...importIds] } },
      _count: { _all: true },
    });
    return new Map(
      importIds.map((id) => [
        id,
        countEntries(
          groups
            .filter(({ entryImportId }) => entryImportId === id)
            .map(({ status, _count }) => ({ status, count: _count._all })),
        ),
      ]),
    );
  }

  /** Of its own entries, whoever added the line, or of its file in the draft of someone else. */
  private async hasPayLine(entryImportId: string): Promise<boolean> {
    const line = await this.prisma.journalEntryLine.findFirst({
      where: {
        AND: [{ OR: [{ entryImportId }, { journalEntry: { entryImportId } }] }, PAYROLL_LINE_WHERE],
      },
      select: { id: true },
    });
    return line !== null;
  }

  private async findTargets(
    companyId: string,
    ids: readonly string[],
  ): Promise<Map<string, IEntryImportMergeTarget>> {
    const rows = await this.prisma.journalEntry.findMany({
      where: { companyId, id: { in: [...ids] } },
      select: MERGE_TARGET_SELECT,
    });
    return new Map(rows.map((row) => [row.id, row]));
  }
}
