import {
  EAuditAction,
  EAuditObjectType,
  EJournalEntryStatus,
  EJournalIssueCode,
  EPayrollImportStatus,
  IPostedPayrollImport,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { fromDateColumn } from '../../database/date-column';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { valuesOf } from '../audit-log/record-history.rules';
import { JournalBatchPostingService } from './journal-batch-posting.service';
import { typedNumberOf } from './journal-batch.rules';
import { journalEntryErrors } from './journal-entry.errors';
import { IEntryViewOptions } from './journal-entry.view';
import { JournalPostingService } from './journal-posting.service';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';
import { findMarkIssues } from './payroll-import-mark.rules';
import { PayrollImportMarksService } from './payroll-import-marks.service';
import {
  composePayrollIssues,
  describePosting,
  maskDraftIssues,
  readLoggedPosting,
  TPayrollPosting,
} from './payroll-import-posting.rules';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import {
  ILockedPayrollImport,
  IPayrollImportActor,
  PayrollImportStateService,
} from './payroll-import-state.service';
import { payrollImportErrors } from './payroll-import.errors';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

type TPostingAnswer = Omit<IPostedPayrollImport, 'payrollImport'>;

/** An import as the page that posts it read it, and what whoever posts it may be told. */
interface IReadImport {
  id: string;
  version: number;
  options: IEntryViewOptions;
}

/** A draft of an import, as its own page read it. */
export interface IReadImportDraft {
  id: string;
  version: number;
  payrollImportId: string;
}

/**
 * Posting the drafts of an import (UC 4.16 steps 5 to 7, data-design 5.8), all at once or one by
 * one: each that can be is posted, the others stay drafts and say what keeps them (5a).
 */
@Injectable()
export class PayrollImportPostingService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly state: PayrollImportStateService,
    private readonly marks: PayrollImportMarksService,
    private readonly batch: JournalBatchPostingService,
    private readonly single: JournalPostingService,
    private readonly auditLog: AuditLogService,
    private readonly reads: PayrollImportReadsService,
  ) {}

  /** Route 8.6. */
  async post(
    { user, audit }: IPayrollImportRequest,
    id: string,
    version: number,
  ): Promise<IPostedPayrollImport> {
    const companyId = workingCompanyOf(user);
    const ask = { id, version, options: await this.reads.readOptions(user.id, companyId) };
    const answer = await this.ledger.run(
      companyId,
      { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
      (tx) => this.postLocked(tx, { companyId, actorId: user.id, at: new Date() }, ask),
    );
    return { payrollImport: await this.reads.readView(user, id), ...answer };
  }

  /**
   * "Ghi sổ" on the page of one draft (5d): the document takes the next number of the import, and
   * the import is posted from its first entry on. Refused in the words of any other draft.
   */
  async postDraft(
    audit: IAuditContext,
    actor: IPayrollImportActor,
    { payrollImportId, ...ask }: IReadImportDraft,
  ): Promise<void> {
    const { companyId, actorId } = actor;
    const options = await this.reads.readOptions(actorId, companyId);
    await this.ledger.run(companyId, { audit }, async (tx) => {
      const locked = await this.state.find(tx, companyId, payrollImportId);
      const draft = await this.single.lockDraft(tx, companyId, ask);
      if (locked === null) {
        throw new Error(`The import of the draft ${draft.id} is not there`);
      }
      const { posted, refused, auditEntries } = await this.batch.post(tx, actor, {
        drafts: [draft],
        givesDocumentNumbers: true,
        typedElsewhere: await this.findTypedNumbers(tx, companyId, payrollImportId),
        extraIssues: findMarkIssues(await this.marks.read(tx, companyId, payrollImportId)),
      });
      const posting = describePosting(posted);
      if (posting === null) {
        const issues = refused.flatMap((entry) => entry.issues);
        const isLocked = issues.some(({ code }) => code === EJournalIssueCode.PeriodNotOpen);
        throw isLocked
          ? journalEntryErrors.periodLocked(fromDateColumn(draft.postingDate).slice(0, 7))
          : journalEntryErrors.postBlocked(maskDraftIssues(issues, options));
      }
      const alone = { ...posting, entryId: draft.id };
      const importAudit = await this.state.markPosted(tx, actor, locked, alone);
      return { result: undefined, auditEntries: [...auditEntries, importAudit] };
    });
  }

  private async postLocked(
    tx: TTx,
    actor: IPayrollImportActor,
    ask: IReadImport,
  ): Promise<{ result: TPostingAnswer; auditEntries: IAuditEntry[] }> {
    const { companyId } = actor;
    const locked = await this.state.lock(tx, companyId, ask.id);
    const entries = await this.state.readEntries(tx, companyId, ask.id);
    const drafts = await this.batch.lockDrafts(
      tx,
      companyId,
      entries.map(({ id }) => id),
    );
    const postedBefore = await this.findSamePress(tx, actor, locked, ask.version);
    if (postedBefore === null) {
      if (drafts.length === 0) {
        throw payrollImportErrors.notDraft();
      }
      this.state.assertAsRead(locked, ask.version);
    }
    const { posted, refused, auditEntries } = await this.batch.post(tx, actor, {
      drafts,
      givesDocumentNumbers: true,
      extraIssues: findMarkIssues(await this.marks.read(tx, companyId, ask.id)),
    });
    const issues = composePayrollIssues(refused, entries, ask.options);
    const posting = describePosting(posted);
    if (posting !== null) {
      const importAudit = await this.state.markPosted(tx, actor, locked, posting);
      return { result: { ...posting, issues }, auditEntries: [...auditEntries, importAudit] };
    }
    if (postedBefore === null) {
      throw payrollImportErrors.postBlocked(issues);
    }
    return { result: { ...postedBefore, issues }, auditEntries: [] };
  }

  /**
   * What this very press posted the first time, for whoever sends it again after an answer that never
   * came (FIN-01 mục 6 dòng 7): it is not posted twice, and is told again. `null` for a press of its
   * own. One version further does not tell the two apart: a draft deleted, or posted on its own page,
   * moves the import on as well. The log says what became of the version read.
   */
  private async findSamePress(
    tx: TTx,
    { companyId, actorId }: IPayrollImportActor,
    { id, status, version, postedById }: ILockedPayrollImport,
    readVersion: number,
  ): Promise<TPayrollPosting | null> {
    const isNext = status === EPayrollImportStatus.Posted && version === readVersion + 1;
    if (!isNext || postedById !== actorId) {
      return null;
    }
    const line = await this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.PayrollImport,
      objectId: id,
      companyId,
      actions: [EAuditAction.Post],
    });
    return valuesOf(line?.before).version === readVersion ? readLoggedPosting(line?.after) : null;
  }

  /** The document numbers typed on the drafts of the import: Finny gives none of them. */
  private async findTypedNumbers(
    tx: TTx,
    companyId: string,
    payrollImportId: string,
  ): Promise<string[]> {
    const drafts = await tx.journalEntry.findMany({
      where: {
        companyId,
        payrollImportId,
        status: EJournalEntryStatus.Draft,
        documentNumber: { not: null },
      },
      select: { documentNumberSource: true, documentNumber: true },
    });
    return uniqueIds(drafts.map(typedNumberOf));
  }
}
