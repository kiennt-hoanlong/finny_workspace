import { EAuditAction, EAuditModule, EAuditObjectType, IPayrollImport } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { LedgerWriteService } from './ledger-write.service';
import { findEntryMarks } from './payroll-import-mark.rules';
import { PayrollImportMarksService } from './payroll-import-marks.service';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import { IPayrollImportActor, PayrollImportStateService } from './payroll-import-state.service';
import { payrollImportErrors } from './payroll-import.errors';

type TTx = Prisma.TransactionClient;

/**
 * "Đã kiểm, bỏ dấu": the file names a department that is not in use, and the account does not ask
 * for one. Whoever may edit the draft says that it stays without, and it can be posted.
 */
@Injectable()
export class PayrollImportMarkDismissalService {
  constructor(
    private readonly drafts: JournalDraftSaveService,
    private readonly ledger: LedgerWriteService,
    private readonly state: PayrollImportStateService,
    private readonly marks: PayrollImportMarksService,
    private readonly reads: PayrollImportReadsService,
  ) {}

  async dismiss(
    { user, audit }: IPayrollImportRequest,
    id: string,
    entryId: string,
  ): Promise<IPayrollImport> {
    const actor = { companyId: workingCompanyOf(user), actorId: user.id, at: new Date() };
    await this.drafts.inTransaction(audit, async (tx) => ({
      result: undefined,
      auditEntries: await this.dismissLocked(tx, actor, { id, entryId }),
    }));
    return this.reads.readView(user, id);
  }

  /** Under the row of the import and that of the draft, as whoever posts or edits it. */
  private async dismissLocked(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    { id, entryId }: { id: string; entryId: string },
  ): Promise<IAuditEntry[]> {
    await this.state.lock(tx, companyId, id);
    await this.ledger.lockEntries(tx, companyId, [entryId]);
    const marks = await this.marks.read(tx, companyId, id);
    const ofEntry = marks.filter((mark) => mark.entryId === entryId);
    const [open] = findEntryMarks(ofEntry);
    if (ofEntry.length === 0 || open?.canDismiss === false) {
      // Posted or deleted since the page read it, or moved to an account that asks for a department.
      throw payrollImportErrors.stale();
    }
    if (open === undefined) {
      // Pressed twice, or completed by someone meanwhile: nothing is left to dismiss.
      return [];
    }
    await tx.payrollImportMark.updateMany({
      where: { journalEntryId: entryId, dismissedAt: null, line: { departmentId: null } },
      data: { dismissedById: actorId, dismissedAt: at },
    });
    const mark = { entryId, code: open.code, ...open.params };
    return [
      {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.PayrollImport,
        module: EAuditModule.Fin13,
        objectId: id,
        companyId,
        before: { mark: { ...mark, dismissed: false } },
        after: { mark: { ...mark, dismissed: true } },
      },
    ];
  }
}
