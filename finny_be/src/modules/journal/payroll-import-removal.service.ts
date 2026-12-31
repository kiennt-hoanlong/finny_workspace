import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalEntryStatus,
  ICancelPayrollImportInput,
  IJournalIssue,
  IPayrollImport,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { AMEND_TARGET_SELECT } from './journal-amend-check.service';
import { findAmendBlockers } from './journal-amend.rules';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { ENTRY_VIEW_SELECT, toJournalEntryView } from './journal-entry.view';
import { JournalRevisionsService } from './journal-revisions.service';
import { LedgerBalanceService } from './ledger-balance.service';
import { LedgerCatalogService } from './ledger-catalog.service';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import { IPayrollImportActor, PayrollImportStateService } from './payroll-import-state.service';
import { payrollImportErrors } from './payroll-import.errors';
import { requireReason } from './require-reason';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** A posted entry as its cancellation reads it: the blockers, and the marks a revision keeps. */
const POSTED_ENTRY_SELECT = {
  ...AMEND_TARGET_SELECT,
  entryNumber: true,
  version: true,
  revisionCount: true,
  checksum: true,
  totalAmount: true,
  postedById: true,
  postedAt: true,
  lines: { select: { accountId: true, fundSourceId: true } },
} satisfies Prisma.JournalEntrySelect;

type TPostedEntry = Prisma.JournalEntryGetPayload<{ select: typeof POSTED_ENTRY_SELECT }>;

interface ICancellation extends IPayrollImportActor {
  reason: string;
}

/** Routes 8.7 and 8.8: an import not posted is deleted, a posted one cancelled (QT-82 g, h). */
@Injectable()
export class PayrollImportRemovalService {
  constructor(
    private readonly drafts: JournalDraftSaveService,
    private readonly ledger: LedgerWriteService,
    private readonly state: PayrollImportStateService,
    private readonly catalog: LedgerCatalogService,
    private readonly balances: LedgerBalanceService,
    private readonly revisions: JournalRevisionsService,
    private readonly reads: PayrollImportReadsService,
    private readonly postingNames: EmployeePostingNameService,
  ) {}

  /**
   * Route 8.7: the import and its drafts, none of which has a number. The file stays in the store,
   * attached to nothing: a document once held by a record is kept (FIN-21 QT-22).
   */
  async remove({ user, audit }: IPayrollImportRequest, id: string, version: number): Promise<void> {
    const companyId = workingCompanyOf(user);
    await this.drafts.inTransaction(
      audit,
      async (tx) => {
        const locked = await this.state.lock(tx, companyId, id);
        this.state.assertDraft(locked, version);
        const files = await tx.journalEntryAttachment.findMany({
          where: { journalEntry: { payrollImportId: id } },
          select: { id: true, journalEntryId: true, storedFileId: true },
        });
        await tx.journalEntry.deleteMany({
          where: { companyId, payrollImportId: id, status: EJournalEntryStatus.Draft },
        });
        await tx.payrollImport.delete({ where: { id } });
        const { salaryMonth, status, fileName, employeeCount, skippedCount } = locked;
        return {
          result: undefined,
          auditEntries: [
            {
              action: EAuditAction.Delete,
              objectType: EAuditObjectType.PayrollImport,
              module: EAuditModule.Fin13,
              objectId: id,
              companyId,
              before: { salaryMonth, status, fileName, employeeCount, skippedCount },
              after: null,
            },
            // Data-design section 6: one DELETE per file link, with the trace of the draft.
            ...files.map((file): IAuditEntry => ({
              action: EAuditAction.Delete,
              objectType: EAuditObjectType.JournalEntryAttachment,
              module: EAuditModule.Fin13,
              objectId: file.id,
              companyId,
              before: { journalEntryId: file.journalEntryId, storedFileId: file.storedFileId },
              after: null,
            })),
          ],
        };
      },
      { timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
    );
  }

  /** Route 8.8: every entry still in the books cancelled, or none. */
  async cancel(
    { user, audit }: IPayrollImportRequest,
    id: string,
    input: ICancelPayrollImportInput,
  ): Promise<IPayrollImport> {
    const companyId = workingCompanyOf(user);
    const reason = requireReason(input.reason);
    await this.ledger.run(companyId, { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS }, async (tx) => {
      const actor: ICancellation = { companyId, actorId: user.id, at: new Date(), reason };
      const locked = await this.state.lock(tx, companyId, id);
      this.state.assertPosted(locked, input.version);
      const entries = await this.lockPostedEntries(tx, companyId, id);
      const entryAudits = await this.cancelEntries(tx, actor, entries, id);
      const importAudit = await this.state.cancel(tx, actor, {
        id,
        reason,
        cancelledEntryCount: entries.length,
      });
      return { result: null, auditEntries: [...entryAudits, importAudit] };
    });
    return this.reads.readView(user, id);
  }

  /** Those cancelled or reversed on their own are passed over. */
  private async lockPostedEntries(
    tx: TTx,
    companyId: string,
    payrollImportId: string,
  ): Promise<TPostedEntry[]> {
    const where = { companyId, payrollImportId, status: EJournalEntryStatus.Posted };
    const found = await tx.journalEntry.findMany({ where, select: { id: true } });
    await this.ledger.lockEntries(
      tx,
      companyId,
      found.map(({ id }) => id),
    );
    return tx.journalEntry.findMany({
      where,
      orderBy: { entryNumberSeq: 'asc' },
      select: POSTED_ENTRY_SELECT,
    });
  }

  /** Data-design 5.5 for all of them, one statement a table: an import may have 5,000 entries. */
  private async cancelEntries(
    tx: TTx,
    actor: ICancellation,
    entries: readonly TPostedEntry[],
    payrollImportId: string,
  ): Promise<IAuditEntry[]> {
    if (entries.length === 0) {
      return [];
    }
    const { companyId, actorId, at, reason } = actor;
    const ids = entries.map(({ id }) => id);
    await this.assertCancellable(tx, companyId, entries);
    const views = await tx.journalEntry.findMany({
      where: { companyId, id: { in: ids } },
      select: ENTRY_VIEW_SELECT,
    });
    const lines = entries.flatMap((entry) => entry.lines);
    const accounts = await this.catalog.readAccounts(
      tx,
      companyId,
      uniqueIds(lines.map(({ accountId }) => accountId)),
      { lock: true },
    );
    // Taken out of the books, the lines change what their fund sources hold (FIN-02 QT-59 g).
    await this.catalog.lockCashSources(
      tx,
      companyId,
      uniqueIds(lines.map(({ fundSourceId }) => fundSourceId)),
    );
    await this.balances.applyEntries(tx, { companyId, entryIds: ids, accounts, sign: -1, at });
    // One query for all of them: the lines go together, and back to their entries.
    const named = await this.postingNames.asPosted(
      tx,
      views.flatMap((view) => view.lines),
    );
    const lineById = new Map(named.map((line) => [line.id, line]));
    const viewById = new Map(
      views.map((view) => {
        const lines = view.lines.map((line) => lineById.get(line.id) ?? line);
        return [view.id, toJournalEntryView({ ...view, lines }, { canSeePayroll: true })];
      }),
    );
    await this.revisions.recordCancellations(
      tx,
      entries.flatMap((entry) => {
        const before = viewById.get(entry.id);
        return before === undefined ? [] : [{ entry, before }];
      }),
      { actorId, at, reason },
    );
    const exported = await tx.misaExportEntry.findMany({
      where: { journalEntryId: { in: ids } },
      distinct: ['journalEntryId'],
      select: { journalEntryId: true },
    });
    const exportedIds = new Set(exported.map(({ journalEntryId }) => journalEntryId));
    const moved = await tx.journalEntry.updateMany({
      where: { companyId, id: { in: ids }, status: EJournalEntryStatus.Posted },
      data: {
        status: EJournalEntryStatus.Cancelled,
        cancelledById: actorId,
        cancelledAt: at,
        cancelReason: reason,
        updatedById: actorId,
        version: { increment: 1 },
      },
    });
    if (moved.count !== ids.length) {
      throw new Error(`Some locked entries of import ${payrollImportId} could not be cancelled`);
    }
    // "Cần xuất lại" (QT-41): only the entries MISA was given.
    await tx.journalEntry.updateMany({
      where: { companyId, id: { in: [...exportedIds] } },
      data: { needsMisaReexport: true },
    });
    return entries.map(({ id, version, revisionCount }): IAuditEntry => ({
      action: EAuditAction.Cancel,
      objectType: EAuditObjectType.JournalEntry,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: { status: EJournalEntryStatus.Posted, version },
      after: {
        status: EJournalEntryStatus.Cancelled,
        reason,
        revisionNo: revisionCount + 1,
        payrollImportId,
        needsMisaReexport: exportedIds.has(id),
      },
    }));
  }

  /** QT-25 for every entry; one that cannot be cancelled keeps them all (UC 4.16, 7a). */
  private async assertCancellable(
    tx: TTx,
    companyId: string,
    entries: readonly TPostedEntry[],
  ): Promise<void> {
    // An entry amended on its own may have moved to another period of the year.
    const locked = await this.catalog.lockPeriods(
      tx,
      companyId,
      uniqueIds(entries.map(({ periodId }) => periodId)),
    );
    const periods = new Map(locked.map((period) => [period.id, period]));
    const reversals = await tx.journalEntry.findMany({
      where: {
        companyId,
        reversesEntryId: { in: entries.map(({ id }) => id) },
        status: EJournalEntryStatus.Draft,
      },
      select: { id: true, reversesEntryId: true },
    });
    const reversalIds = new Map(reversals.map(({ id, reversesEntryId }) => [reversesEntryId, id]));
    const blockers = entries.flatMap((entry) => {
      const period = periods.get(entry.periodId);
      if (period === undefined) {
        throw new Error(`The period of entry ${entry.id} is not of its company`);
      }
      return findAmendBlockers({
        status: entry.status,
        kind: entry.kind,
        hasSourceDocument: entry.sourceDocumentId !== null,
        period,
        pendingReversalId: reversalIds.get(entry.id) ?? null,
      }).map((blocker): IJournalIssue => ({
        ...blocker,
        entryId: entry.id,
        params: { ...blocker.params, entryNumber: entry.entryNumber },
      }));
    });
    if (blockers.length > 0) {
      throw payrollImportErrors.cancelBlocked(blockers);
    }
  }
}
