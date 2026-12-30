import {
  ADMIN_LIST_PAGE_SIZE,
  EJournalEntryStatus,
  EMergedRowsState,
  IEntryImport,
  IEntryImportDetail,
  IEntryImportListEntry,
  IEntryImportPageQuery,
  IEntryImportTakenInDocument,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { readInBatches } from '../../database/in-batches';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { ENTRIES_WITH_ROWS_OF, findPayrollIds } from './entry-import-known';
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
  IMergeTargetView,
  MERGE_TARGET_SELECT,
  NO_ENTRIES,
  TMergeTargetRow,
  toEntryImport,
  toEntryImportDetail,
  toEntryImportListEntry,
  toMergeTargetView,
} from './entry-import.view';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { PAYROLL_LINES } from './ledger-lines.service';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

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
    const [counts, totals, hasPayLine, targets, takenIn, hasPayrollImport, lastPosting, canSee] =
      await Promise.all([
        this.countEntries([id]),
        this.prisma.journalEntry.aggregate({
          where: { entryImportId: id },
          _sum: { totalAmount: true },
        }),
        this.hasPayLine(id),
        this.findTargets(
          companyId,
          id,
          readMergedDocuments(row.mergedDocuments).map(({ journalEntryId }) => journalEntryId),
        ),
        this.findTakenIn(this.prisma, id),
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
        takenIn,
        hasPayrollImport,
        lastPosting,
      },
      { canSeePayroll: canSee },
    );
  }

  /**
   * The rows of other files that go with the import when it is deleted or cancelled: those its drafts
   * and its entries in the books took, one an entry and a file, in the order of the file.
   */
  async findTakenIn(db: TTx, id: string): Promise<IEntryImportTakenInDocument[]> {
    const lines = await db.journalEntryLine.findMany({
      where: {
        journalEntry: {
          entryImportId: id,
          status: { in: [EJournalEntryStatus.Draft, EJournalEntryStatus.Posted] },
        },
        AND: [{ entryImportId: { not: null } }, { entryImportId: { not: id } }],
      },
      distinct: ['journalEntryId', 'entryImportId'],
      orderBy: [{ journalEntry: { entryImportRow: 'asc' } }, { lineNo: 'asc' }],
      select: {
        journalEntryId: true,
        entryImport: { select: { storedFile: { select: { fileName: true } } } },
      },
    });
    const holders = await readInBatches(
      uniqueIds(lines.map(({ journalEntryId }) => journalEntryId)),
      (batch) =>
        db.journalEntry.findMany({
          where: { id: { in: batch } },
          select: { id: true, documentNumber: true },
        }),
    );
    const numberOf = new Map(
      holders.map(({ id: entryId, documentNumber }) => [entryId, documentNumber]),
    );
    return lines.flatMap(({ journalEntryId, entryImport }) =>
      entryImport === null
        ? []
        : [
            {
              documentNumber: numberOf.get(journalEntryId) ?? null,
              fileName: entryImport.storedFile.fileName,
            },
          ],
    );
  }

  /**
   * The entries of another making that keep the rows of the import when it is deleted or cancelled:
   * the `KEPT` of `merged`. Of a draft it changes the moment somebody posts it.
   */
  async countKeptIn(db: TTx, companyId: string, id: string): Promise<number> {
    const found = await db.journalEntry.findMany({
      where: { companyId, ...ENTRIES_WITH_ROWS_OF(id) },
      select: { id: true },
    });
    const holders = await this.readTargets(
      db,
      companyId,
      found.map((holder) => holder.id),
    );
    return holders.filter(
      (holder) => toMergeTargetView(holder, id).rowsState === EMergedRowsState.Kept,
    ).length;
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

  /** QT-59 d: whether they see what each person is paid. */
  async canSeePayroll(user: IAuthUser, companyId: string): Promise<boolean> {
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
        AND: [{ OR: [{ entryImportId }, { journalEntry: { entryImportId } }] }, PAYROLL_LINES],
      },
      select: { id: true },
    });
    return line !== null;
  }

  private async findTargets(
    companyId: string,
    entryImportId: string,
    ids: readonly string[],
  ): Promise<Map<string, IMergeTargetView>> {
    const rows = await this.readTargets(this.prisma, companyId, ids);
    return new Map(rows.map((row) => [row.id, toMergeTargetView(row, entryImportId)]));
  }

  private readTargets(
    db: TTx,
    companyId: string,
    ids: readonly string[],
  ): Promise<TMergeTargetRow[]> {
    return readInBatches(ids, (batch) =>
      db.journalEntry.findMany({
        where: { companyId, id: { in: batch } },
        select: MERGE_TARGET_SELECT,
      }),
    );
  }
}
