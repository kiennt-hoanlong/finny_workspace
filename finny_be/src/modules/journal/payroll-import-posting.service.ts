import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPayrollImportStatus,
  IJournalIssue,
  IPostedPayrollImport,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IRefusedDraft } from './journal-batch-check.service';
import { IPostedDraft, JournalBatchPostingService } from './journal-batch-posting.service';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import { IPayrollImportActor, PayrollImportStateService } from './payroll-import-state.service';
import { payrollImportErrors } from './payroll-import.errors';

type TTx = Prisma.TransactionClient;

/**
 * Route 8.6 (UC 4.16 steps 5 to 7, data-design 5.8): every draft of an import posted at once, or
 * none.
 */
@Injectable()
export class PayrollImportPostingService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly state: PayrollImportStateService,
    private readonly batch: JournalBatchPostingService,
    private readonly reads: PayrollImportReadsService,
  ) {}

  async post(
    { user, audit }: IPayrollImportRequest,
    id: string,
    version: number,
  ): Promise<IPostedPayrollImport> {
    const companyId = workingCompanyOf(user);
    const entryNumbers = await this.ledger.run(
      companyId,
      { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
      (tx) => this.postLocked(tx, { companyId, actorId: user.id, at: new Date() }, { id, version }),
    );
    return { payrollImport: await this.reads.readView(user, id), entryNumbers };
  }

  private async postLocked(
    tx: TTx,
    actor: IPayrollImportActor,
    ask: { id: string; version: number },
  ) {
    const { companyId } = actor;
    const locked = await this.state.lock(tx, companyId, ask.id);
    this.state.assertDraft(locked, ask.version);
    // By employee code, the order the numbers go in (QT-82 f).
    const order = await tx.journalEntry.findMany({
      where: { companyId, payrollImportId: ask.id },
      orderBy: { payrollEmployee: { code: 'asc' } },
      select: { id: true, payrollEmployee: { select: { code: true } } },
    });
    const drafts = await this.batch.lockDrafts(
      tx,
      companyId,
      order.map(({ id }) => id),
    );
    const { posted, refused, auditEntries } = await this.batch.post(tx, actor, {
      drafts,
      givesDocumentNumbers: true,
    });
    if (refused.length > 0) {
      const codes = new Map(order.map((entry) => [entry.id, entry.payrollEmployee?.code ?? '']));
      throw payrollImportErrors.postBlocked(this.composeIssues(refused, codes));
    }
    const importAudit = await this.markImportPosted(tx, actor, ask, posted);
    return { result: this.rangeOf(posted), auditEntries: [...auditEntries, importAudit] };
  }

  /** Each issue with the entry it is about, and the employee the entry pays. */
  private composeIssues(
    refused: readonly IRefusedDraft[],
    employeeCodes: ReadonlyMap<string, string>,
  ): IJournalIssue[] {
    return refused.flatMap(({ id, issues }) =>
      issues.map((issue) => ({
        ...issue,
        entryId: id,
        params: { ...issue.params, employeeCode: employeeCodes.get(id) ?? '' },
      })),
    );
  }

  private async markImportPosted(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    { id, version }: { id: string; version: number },
    posted: readonly IPostedDraft[],
  ): Promise<IAuditEntry> {
    const moved = await tx.payrollImport.updateMany({
      where: { id, companyId, status: EPayrollImportStatus.Draft, version },
      data: {
        status: EPayrollImportStatus.Posted,
        postedById: actorId,
        postedAt: at,
        version: { increment: 1 },
      },
    });
    if (moved.count !== 1) {
      throw new Error(`The locked import ${id} could not be posted`);
    }
    return {
      action: EAuditAction.Post,
      objectType: EAuditObjectType.PayrollImport,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: { status: EPayrollImportStatus.Draft, version },
      after: {
        status: EPayrollImportStatus.Posted,
        entryCount: posted.length,
        entryNumbers: this.rangeOf(posted),
      },
    };
  }

  private rangeOf(posted: readonly IPostedDraft[]): IPostedPayrollImport['entryNumbers'] {
    const [first] = posted;
    const last = posted.at(-1);
    if (first === undefined || last === undefined) {
      throw new Error('An import to post has no entry');
    }
    return { first: first.entryNumber, last: last.entryNumber };
  }
}
