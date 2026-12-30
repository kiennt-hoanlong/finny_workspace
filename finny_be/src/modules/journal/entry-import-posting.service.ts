import {
  EJournalEntryStatus,
  IEntryImportPosting,
  IPostedEntryImport,
  IPostEntryImportInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { EntryImportLinesService, pickDueDates, withDueDates } from './entry-import-lines.service';
import { compareForNumbers, describePosting } from './entry-import-posting.rules';
import { EntryImportReadsService } from './entry-import-reads.service';
import {
  EntryImportStateService,
  IEntryImportActor,
  ILockedEntryImport,
} from './entry-import-state.service';
import { entryImportErrors } from './entry-import.errors';
import { IJournalRequest } from './journal-access.service';
import { JournalBatchPostingService } from './journal-batch-posting.service';
import { TSavedEntry } from './journal-entry-saved';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';

type TTx = Prisma.TransactionClient;

/**
 * "Ghi sổ lần nhập" (UC 4.17 bước 5 to 7): every draft of the import that can be posted is, in one
 * transaction, with consecutive numbers in each year; the others stay drafts (5a). A draft posted by
 * itself (5d) goes the way of any other, under the same checks: `JournalPostingService`.
 */
@Injectable()
export class EntryImportPostingService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly state: EntryImportStateService,
    private readonly lines: EntryImportLinesService,
    private readonly batch: JournalBatchPostingService,
    private readonly reads: EntryImportReadsService,
  ) {}

  async post(
    { user, audit }: IJournalRequest,
    id: string,
    ask: IPostEntryImportInput,
  ): Promise<IPostedEntryImport> {
    const companyId = workingCompanyOf(user);
    const posting = await this.ledger.run(
      companyId,
      { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
      (tx) => this.postLocked(tx, { companyId, actorId: user.id, at: new Date() }, id, ask),
    );
    return { entryImport: await this.reads.readView(user, id), posting };
  }

  private async postLocked(
    tx: TTx,
    actor: IEntryImportActor,
    id: string,
    ask: IPostEntryImportInput,
  ): Promise<{ result: IEntryImportPosting | null; auditEntries: IAuditEntry[] }> {
    const { companyId } = actor;
    const locked = await this.state.lock(tx, companyId, id);
    if (this.isSentAgain(locked, ask, actor)) {
      return { result: await this.state.findLastPosting(tx, companyId, id), auditEntries: [] };
    }
    const drafts = await this.lockDrafts(tx, companyId, id);
    const takenIn = await this.reads.findTakenIn(tx, id);
    const isAsAsked =
      locked.version === ask.version &&
      drafts.length === ask.draftCount &&
      takenIn.length === ask.takenInCount;
    if (!isAsAsked) {
      throw entryImportErrors.stale();
    }
    const dueDates = await this.lines.findDueDates(tx, companyId, drafts);
    const { posted, auditEntries } = await this.batch.post(tx, actor, {
      drafts: drafts.map((draft) => withDueDates(draft, dueDates)),
      givesDocumentNumbers: false,
      extraIssues: await this.lines.findMarkIssues(tx, drafts),
    });
    const posting = describePosting(posted, drafts);
    if (posting === null) {
      return { result: null, auditEntries: [] };
    }
    const postedIds = new Set(posted.map((entry) => entry.id));
    const postedDrafts = drafts.filter((draft) => postedIds.has(draft.id));
    await this.lines.writeDueDates(tx, pickDueDates(postedDrafts, dueDates));
    const importAudit = await this.state.markPosted(tx, actor, locked, posting);
    return { result: posting, auditEntries: [...auditEntries, importAudit] };
  }

  /** The same press sent again by whoever made it, as after an answer that never came. */
  private isSentAgain(
    { version, lastPostedById, cancelledAt }: ILockedEntryImport,
    ask: IPostEntryImportInput,
    { actorId }: IEntryImportActor,
  ): boolean {
    return cancelledAt === null && version === ask.version + 1 && lastPostedById === actorId;
  }

  /** The drafts it has now, held, in the order their numbers go. */
  private async lockDrafts(tx: TTx, companyId: string, id: string): Promise<TSavedEntry[]> {
    const rows = await tx.journalEntry.findMany({
      where: { companyId, entryImportId: id, status: EJournalEntryStatus.Draft },
      select: { id: true },
    });
    const drafts = await this.batch.lockDrafts(
      tx,
      companyId,
      rows.map((row) => row.id),
    );
    // Read under the lock: a draft may have been given another date since the first read.
    return drafts.sort(compareForNumbers);
  }
}
