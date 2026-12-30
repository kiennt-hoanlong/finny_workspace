import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ICancelPayrollImportInput,
  IPayrollImport,
  PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireText } from '../../common/exceptions/fields-rejected';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalBatchCancelService } from './journal-batch-cancel.service';
import { JournalDraftDeletionService } from './journal-draft-deletion.service';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import { PayrollImportStateService } from './payroll-import-state.service';
import { payrollImportErrors } from './payroll-import.errors';

type TTx = Prisma.TransactionClient;

/** Routes 8.7 and 8.8: an import not posted is deleted, a posted one cancelled (QT-82 g, h). */
@Injectable()
export class PayrollImportRemovalService {
  constructor(
    private readonly drafts: JournalDraftSaveService,
    private readonly deletion: JournalDraftDeletionService,
    private readonly ledger: LedgerWriteService,
    private readonly state: PayrollImportStateService,
    private readonly batch: JournalBatchCancelService,
    private readonly reads: PayrollImportReadsService,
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
        const entryIds = await this.readEntryIds(tx, companyId, id);
        // One deleted on its own since it was read is not there to be held.
        const held = new Set(await this.ledger.lockEntries(tx, companyId, entryIds));
        const draftAudits = await this.deletion.deleteAll(
          tx,
          { companyId, actorId: user.id, at: new Date() },
          entryIds.filter((entryId) => held.has(entryId)),
        );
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
            ...draftAudits,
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
    const reason = requireText('reason', input.reason, PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH);
    await this.ledger.run(companyId, { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS }, async (tx) => {
      const actor = { companyId, actorId: user.id, at: new Date(), reason };
      const locked = await this.state.lock(tx, companyId, id);
      this.state.assertPosted(locked, input.version);
      const { cancelledIds, auditEntries } = await this.batch.cancel(tx, actor, {
        entryIds: await this.readEntryIds(tx, companyId, id),
        trace: { payrollImportId: id },
        refuse: payrollImportErrors.cancelBlocked,
      });
      const importAudit = await this.state.cancel(tx, actor, {
        id,
        reason,
        cancelledEntryCount: cancelledIds.length,
      });
      return { result: null, auditEntries: [...auditEntries, importAudit] };
    });
    return this.reads.readView(user, id);
  }

  /** Every entry of the import, whatever became of it, by employee code. */
  private async readEntryIds(
    tx: TTx,
    companyId: string,
    payrollImportId: string,
  ): Promise<string[]> {
    const rows = await tx.journalEntry.findMany({
      where: { companyId, payrollImportId },
      orderBy: { payrollEmployee: { code: 'asc' } },
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }
}
