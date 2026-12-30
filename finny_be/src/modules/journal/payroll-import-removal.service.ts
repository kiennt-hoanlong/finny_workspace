import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPayrollImportStatus,
  ICancelledPayrollImport,
  ICancelPayrollImportInput,
  PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireText } from '../../common/exceptions/fields-rejected';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { valuesOf } from '../audit-log/record-history.rules';
import { JournalBatchCancelService } from './journal-batch-cancel.service';
import { JournalDraftDeletionService } from './journal-draft-deletion.service';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import {
  ILockedPayrollImport,
  IPayrollImportActor,
  PayrollImportStateService,
} from './payroll-import-state.service';
import { payrollImportErrors } from './payroll-import.errors';

type TTx = Prisma.TransactionClient;

type TCancelActor = IPayrollImportActor & { reason: string };

/** An import as the page that acts on it read it. */
interface IReadImport {
  id: string;
  version: number;
}

/** Routes 8.7 and 8.8: an import not posted is deleted, a posted one cancelled (QT-82 g, h). */
@Injectable()
export class PayrollImportRemovalService {
  constructor(
    private readonly drafts: JournalDraftSaveService,
    private readonly deletion: JournalDraftDeletionService,
    private readonly ledger: LedgerWriteService,
    private readonly state: PayrollImportStateService,
    private readonly batch: JournalBatchCancelService,
    private readonly auditLog: AuditLogService,
    private readonly reads: PayrollImportReadsService,
  ) {}

  /**
   * Route 8.7: the import and its drafts, none of which has a number. The file stays in the store,
   * attached to nothing: a document once held by a record is kept (FIN-21 QT-22).
   */
  async remove({ user, audit }: IPayrollImportRequest, id: string, version: number): Promise<void> {
    const actor = { companyId: workingCompanyOf(user), actorId: user.id, at: new Date() };
    await this.drafts.inTransaction(
      audit,
      async (tx) => ({
        result: undefined,
        auditEntries: await this.removeLocked(tx, actor, { id, version }),
      }),
      { timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
    );
  }

  /** Route 8.8: every entry still in the books cancelled, or none. */
  async cancel(
    { user, audit }: IPayrollImportRequest,
    id: string,
    input: ICancelPayrollImportInput,
  ): Promise<ICancelledPayrollImport> {
    const companyId = workingCompanyOf(user);
    const reason = requireText('reason', input.reason, PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH);
    const cancelledCount = await this.ledger.run(
      companyId,
      { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
      (tx) => {
        const actor = { companyId, actorId: user.id, at: new Date(), reason };
        return this.cancelLocked(tx, actor, { id, version: input.version });
      },
    );
    return { ...(await this.reads.readView(user, id)), cancelledCount };
  }

  /** Asked again by whoever deleted it, it is done (FIN-01 mục 6 dòng 7). */
  private async removeLocked(
    tx: TTx,
    actor: IPayrollImportActor,
    { id, version }: IReadImport,
  ): Promise<IAuditEntry[]> {
    const { companyId, actorId } = actor;
    const locked = await this.state.find(tx, companyId, id);
    if (locked === null) {
      const removal = await this.state.findRemoval(tx, companyId, id);
      if (removal?.actorId === actorId) {
        return [];
      }
      throw removal?.refusal ?? payrollImportErrors.notFound();
    }
    this.state.assertDraft(locked, version);
    const entryIds = await this.readEntryIds(tx, companyId, id);
    // One deleted on its own since it was read is not there to be held.
    const held = new Set(await this.ledger.lockEntries(tx, companyId, entryIds));
    const draftAudits = await this.deletion.deleteAll(
      tx,
      actor,
      entryIds.filter((entryId) => held.has(entryId)),
    );
    await tx.payrollImport.delete({ where: { id } });
    const { salaryMonth, status, fileName, employeeCount, skippedCount } = locked;
    return [
      {
        action: EAuditAction.Delete,
        objectType: EAuditObjectType.PayrollImport,
        module: EAuditModule.Fin13,
        objectId: id,
        companyId,
        before: { salaryMonth, status, fileName, employeeCount, skippedCount },
        after: null,
      },
      ...draftAudits,
    ];
  }

  /** `result`: how many entries it cancels, or cancelled when it is the same press sent again. */
  private async cancelLocked(
    tx: TTx,
    actor: TCancelActor,
    ask: IReadImport,
  ): Promise<{ result: number; auditEntries: IAuditEntry[] }> {
    const { companyId, reason } = actor;
    const locked = await this.state.lock(tx, companyId, ask.id);
    if (this.isSentAgain(locked, ask.version, actor)) {
      return { result: await this.findCancelledCount(tx, companyId, ask.id), auditEntries: [] };
    }
    this.state.assertPosted(locked, ask.version);
    const { cancelledIds, auditEntries } = await this.batch.cancel(tx, actor, {
      entryIds: await this.readEntryIds(tx, companyId, ask.id),
      trace: { payrollImportId: ask.id },
      refuse: payrollImportErrors.cancelBlocked,
    });
    const importAudit = await this.state.cancel(tx, actor, {
      id: ask.id,
      reason,
      cancelledEntryCount: cancelledIds.length,
    });
    return { result: cancelledIds.length, auditEntries: [...auditEntries, importAudit] };
  }

  /** By whoever cancelled it, for the reason they gave: with another one it is another request. */
  private isSentAgain(
    { status, version, cancelledById, cancelReason }: ILockedPayrollImport,
    readVersion: number,
    { actorId, reason }: TCancelActor,
  ): boolean {
    return (
      status === EPayrollImportStatus.Cancelled &&
      version === readVersion + 1 &&
      cancelledById === actorId &&
      cancelReason === reason
    );
  }

  /** As the cancellation of the import logged it. */
  private async findCancelledCount(tx: TTx, companyId: string, id: string): Promise<number> {
    const line = await this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.PayrollImport,
      objectId: id,
      companyId,
      actions: [EAuditAction.Cancel],
    });
    const { cancelledEntryCount } = valuesOf(line?.after);
    return typeof cancelledEntryCount === 'number' ? cancelledEntryCount : 0;
  }

  private async readEntryIds(tx: TTx, companyId: string, id: string): Promise<string[]> {
    const entries = await this.state.readEntries(tx, companyId, id);
    return entries.map((entry) => entry.id);
  }
}
