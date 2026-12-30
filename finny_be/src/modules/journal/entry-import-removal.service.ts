import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EEntryImportStatus,
  EJournalEntryStatus,
  ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH,
  ICancelEntryImportInput,
  ICancelledEntryImport,
  IDeleteEntryImportInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireText } from '../../common/exceptions/fields-rejected';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { EntryImportMergeService } from './entry-import-merge.service';
import { EntryImportReadsService } from './entry-import-reads.service';
import {
  EntryImportStateService,
  IEntryImportActor,
  ILockedEntryImport,
} from './entry-import-state.service';
import { findEntryImportStatus } from './entry-import-status.rules';
import { entryImportErrors } from './entry-import.errors';
import { countEntries } from './entry-import.view';
import { IJournalRequest } from './journal-access.service';
import { JournalBatchCancelService } from './journal-batch-cancel.service';
import { JournalDraftDeletionService } from './journal-draft-deletion.service';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';

type TTx = Prisma.TransactionClient;

type TCancelActor = IEntryImportActor & { reason: string };

/** The import as the dialog showed it; `postedCount` only when it is cancelled. */
type TAskedImport = IDeleteEntryImportInput & Partial<Pick<ICancelEntryImportInput, 'postedCount'>>;

/** The import and its entries, held and then read. */
interface IHeldImport {
  status: EEntryImportStatus;
  entryIds: string[];
  draftIds: string[];
}

/**
 * "Xóa lần nhập" of an import none of whose entries was ever posted, "Hủy lần nhập" of any other (UC
 * 4.17, 5b and 7a). Both take the rows of its file out of the drafts of others they were added to.
 */
@Injectable()
export class EntryImportRemovalService {
  constructor(
    private readonly drafts: JournalDraftSaveService,
    private readonly deletion: JournalDraftDeletionService,
    private readonly ledger: LedgerWriteService,
    private readonly batch: JournalBatchCancelService,
    private readonly state: EntryImportStateService,
    private readonly merges: EntryImportMergeService,
    private readonly reads: EntryImportReadsService,
  ) {}

  /**
   * 5b: the import and its drafts, none of which has a number. The file stays in the store, attached
   * to nothing: a document once held by a record is kept (FIN-21 QT-22).
   */
  async remove(
    { user, audit }: IJournalRequest,
    id: string,
    ask: IDeleteEntryImportInput,
  ): Promise<void> {
    const actor = { companyId: workingCompanyOf(user), actorId: user.id, at: new Date() };
    await this.drafts.inTransaction(
      audit,
      async (tx) => ({
        result: undefined,
        auditEntries: await this.removeLocked(tx, actor, id, ask),
      }),
      { timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
    );
  }

  /** 7a: every entry still in the books is cancelled, or none is, and the drafts left are deleted. */
  async cancel(
    { user, audit }: IJournalRequest,
    id: string,
    { reason: typed, ...ask }: ICancelEntryImportInput,
  ): Promise<ICancelledEntryImport> {
    const companyId = workingCompanyOf(user);
    const reason = requireText('reason', typed, ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH);
    const cancelledCount = await this.ledger.run(
      companyId,
      { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
      (tx) =>
        this.cancelLocked(tx, { companyId, actorId: user.id, at: new Date(), reason }, id, ask),
    );
    return { entryImport: await this.reads.readView(user, id), cancelledCount };
  }

  /** Asked again by whoever deleted it, it is done (d10 k). */
  private async removeLocked(
    tx: TTx,
    actor: IEntryImportActor,
    id: string,
    ask: IDeleteEntryImportInput,
  ): Promise<IAuditEntry[]> {
    const { companyId, actorId } = actor;
    const locked = await this.state.find(tx, companyId, id);
    if (locked === null) {
      const removal = await this.state.findRemoval(tx, companyId, id);
      if (removal?.actorId === actorId) {
        return [];
      }
      throw removal?.refusal ?? entryImportErrors.notFound();
    }
    await this.assertNothingPosted(tx, companyId, locked);
    const { status, draftIds } = await this.hold(tx, companyId, locked, ask);
    if (status !== EEntryImportStatus.Draft) {
      throw entryImportErrors.stale();
    }
    const { auditEntries: mergeAudits, keptIn } = await this.merges.takeOut(tx, actor, id);
    const draftAudits = await this.deletion.deleteAll(tx, actor, draftIds);
    await tx.entryImport.delete({ where: { id } });
    return [
      {
        action: EAuditAction.Delete,
        objectType: EAuditObjectType.EntryImport,
        module: EAuditModule.Fin13,
        objectId: id,
        companyId,
        before: { fileName: locked.fileName, status, deletedDraftCount: draftIds.length, keptIn },
        after: null,
      },
      ...mergeAudits,
      ...draftAudits,
    ];
  }

  /**
   * An entry posted stays so for good: it is not waited for, as whoever cancels it alone waits for the
   * import, which is held here (`followCancellation`).
   */
  private async assertNothingPosted(
    tx: TTx,
    companyId: string,
    { id, cancelledAt }: ILockedEntryImport,
  ): Promise<void> {
    const posted = await tx.journalEntry.count({
      where: { companyId, entryImportId: id, status: { not: EJournalEntryStatus.Draft } },
    });
    if (posted > 0 || cancelledAt !== null) {
      throw entryImportErrors.stale();
    }
  }

  /** `result`: how many entries it cancels, or cancelled when it is the same press sent again. */
  private async cancelLocked(
    tx: TTx,
    actor: TCancelActor,
    id: string,
    ask: TAskedImport,
  ): Promise<{ result: number; auditEntries: IAuditEntry[] }> {
    const { companyId, reason } = actor;
    const locked = await this.state.lock(tx, companyId, id);
    if (this.isSentAgain(locked, ask, actor)) {
      return {
        result: await this.state.findCancelledCount(tx, companyId, id),
        auditEntries: [],
      };
    }
    const { status, entryIds, draftIds } = await this.hold(tx, companyId, locked, ask);
    if (status !== EEntryImportStatus.Posted && status !== EEntryImportStatus.PartlyPosted) {
      throw entryImportErrors.stale();
    }
    const { cancelledIds, auditEntries } = await this.batch.cancel(tx, actor, {
      entryIds,
      trace: { entryImportId: id },
      refuse: (blockers) => entryImportErrors.cancelBlocked(locked.fileName, blockers),
    });
    const { auditEntries: mergeAudits, keptIn } = await this.merges.takeOut(tx, actor, id);
    const importAudit = await this.state.cancel(tx, actor, locked, {
      status,
      reason,
      cancelledEntryCount: cancelledIds.length,
      deletedDraftCount: draftIds.length,
      keptIn,
    });
    return {
      result: cancelledIds.length,
      auditEntries: [...auditEntries, ...mergeAudits, importAudit],
    };
  }

  /** By whoever cancelled it, for the reason they gave: with another one it is another request. */
  private isSentAgain(
    { version, cancelledAt, cancelledById, cancelReason }: ILockedEntryImport,
    ask: TAskedImport,
    { actorId, reason }: TCancelActor,
  ): boolean {
    return (
      cancelledAt !== null &&
      version === ask.version + 1 &&
      cancelledById === actorId &&
      cancelReason === reason
    );
  }

  /**
   * Its entries and those that took rows of its file, held together in the order of their ids, then
   * read. What the question said must still be so: nothing goes that it did not tell of (5c).
   */
  private async hold(
    tx: TTx,
    companyId: string,
    { id, version, cancelledAt }: ILockedEntryImport,
    ask: TAskedImport,
  ): Promise<IHeldImport> {
    const where = { companyId, entryImportId: id };
    const own = await tx.journalEntry.findMany({ where, select: { id: true } });
    const holderIds = await this.merges.findHolderIds(tx, companyId, id);
    await this.ledger.lockEntries(tx, companyId, [...own.map((entry) => entry.id), ...holderIds]);
    const entries = await tx.journalEntry.findMany({
      where,
      orderBy: { entryImportRow: 'asc' },
      select: { id: true, status: true },
    });
    const counts = countEntries(entries.map(({ status }) => ({ status, count: 1 })));
    const takenIn = await this.reads.findTakenIn(tx, id);
    const isAsAsked =
      version === ask.version &&
      counts.draftCount === ask.draftCount &&
      (ask.postedCount === undefined || counts.postedCount === ask.postedCount) &&
      takenIn.length === ask.takenInCount &&
      (await this.reads.countKeptIn(tx, companyId, id)) === ask.keptInCount;
    if (!isAsAsked) {
      throw entryImportErrors.stale();
    }
    return {
      status: findEntryImportStatus({ ...counts, cancelledAt }),
      entryIds: entries.map((entry) => entry.id),
      draftIds: entries.flatMap((entry) =>
        entry.status === EJournalEntryStatus.Draft ? [entry.id] : [],
      ),
    };
  }
}
