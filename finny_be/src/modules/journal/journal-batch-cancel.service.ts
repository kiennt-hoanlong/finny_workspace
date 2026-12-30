import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalEntryStatus,
  IJournalEntry,
  IJournalIssue,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { inBatches, readInBatches } from '../../database/in-batches';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { AMEND_TARGET_SELECT } from './journal-amend-check.service';
import { findAmendBlockers } from './journal-amend.rules';
import { mergeCancelBlockers } from './journal-batch.rules';
import { JournalDraftDeletionService } from './journal-draft-deletion.service';
import { ENTRY_VIEW_SELECT, toJournalEntryView } from './journal-entry.view';
import { JournalRevisionsService } from './journal-revisions.service';
import { LedgerBalanceService } from './ledger-balance.service';
import { LedgerCatalogService } from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';
import { PostingSuggestionStatsService } from './posting-suggestion-stats.service';
import { inOrderOf, uniqueIds } from './unique-ids';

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

/** Who cancels an import, when and why. */
export interface IBatchCancelActor {
  companyId: string;
  actorId: string;
  at: Date;
  reason: string;
}

export interface IBatchCancelAsk {
  /** Every entry the import made: each is dealt with by what became of it since. */
  entryIds: readonly string[];
  /** What the audit line of an entry says of the import it went with, such as its id. */
  trace: Record<string, unknown>;
  /** The refusal of the import, made of everything that keeps its entries in the books. */
  refuse: (blockers: IJournalIssue[]) => AppException;
}

export interface IBatchCancellation {
  /** In the order of their numbers. */
  cancelledIds: string[];
  deletedDraftIds: string[];
  /** One per entry cancelled and per draft deleted, for the end of the transaction. */
  auditEntries: IAuditEntry[];
}

/**
 * The entries of an import taken out of the books together (UC 4.16 step 7, UC 4.17, data-design
 * 5.8), always inside `LedgerWriteService.run` with `LEDGER_BATCH_TIMEOUT_MS`: every one still in
 * the books is cancelled as data-design 5.5 cancels one, or none is, and the drafts left are deleted
 * with them. Those cancelled or reversed on their own are passed over. One statement a table: an
 * import may have thousands of entries, and the books of the company wait for all of it. Only the
 * history is written in batches: it holds each entry whole, too much to have them all in memory.
 *
 * It knows nothing of the import: the caller holds its row first and moves it to its next status,
 * also when no entry was left to cancel.
 */
@Injectable()
export class JournalBatchCancelService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly catalog: LedgerCatalogService,
    private readonly balances: LedgerBalanceService,
    private readonly suggestionStats: PostingSuggestionStatsService,
    private readonly revisions: JournalRevisionsService,
    private readonly postingNames: EmployeePostingNameService,
    private readonly deletion: JournalDraftDeletionService,
  ) {}

  async cancel(
    tx: TTx,
    actor: IBatchCancelActor,
    ask: IBatchCancelAsk,
  ): Promise<IBatchCancellation> {
    const { companyId } = actor;
    await this.ledger.lockEntries(tx, companyId, ask.entryIds);
    const where = { companyId, id: { in: [...ask.entryIds] } };
    const posted = await tx.journalEntry.findMany({
      where: { ...where, status: EJournalEntryStatus.Posted },
      orderBy: [{ fiscalYear: { startDate: 'asc' } }, { entryNumberSeq: 'asc' }],
      select: { id: true },
    });
    const postedIds = posted.map(({ id }) => id);
    const entries = inOrderOf(
      postedIds,
      await readInBatches(postedIds, (batch) =>
        tx.journalEntry.findMany({
          where: { companyId, id: { in: batch } },
          select: POSTED_ENTRY_SELECT,
        }),
      ),
    );
    const drafts = await tx.journalEntry.findMany({
      where: { ...where, status: EJournalEntryStatus.Draft },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    const cancelAudits = await this.cancelPosted(tx, actor, entries, ask);
    const deletedDraftIds = drafts.map(({ id }) => id);
    const deleteAudits = await this.deletion.deleteAll(tx, actor, deletedDraftIds);
    return {
      cancelledIds: entries.map(({ id }) => id),
      deletedDraftIds,
      auditEntries: [...cancelAudits, ...deleteAudits],
    };
  }

  private async cancelPosted(
    tx: TTx,
    actor: IBatchCancelActor,
    entries: readonly TPostedEntry[],
    { trace, refuse }: IBatchCancelAsk,
  ): Promise<IAuditEntry[]> {
    if (entries.length === 0) {
      return [];
    }
    const { companyId, at } = actor;
    const entryIds = entries.map(({ id }) => id);
    const blockers = await this.findBlockers(tx, companyId, entries);
    if (blockers.length > 0) {
      throw refuse(blockers);
    }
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
    await this.keepRevisions(tx, actor, entries);
    await this.balances.applyEntries(tx, { companyId, entryIds, accounts, sign: -1, at });
    await this.suggestionStats.applyAll(tx, { companyId, entryIds, sign: -1, at });
    await this.markCancelled(tx, actor, entryIds);
    const exportedIds = await this.markForReexport(tx, companyId, entryIds);
    return entries.map((entry) => this.composeAudit(actor, entry, trace, exportedIds));
  }

  /** QT-25 for every entry; one that cannot be cancelled keeps them all (UC 4.16, 7a). */
  private async findBlockers(
    tx: TTx,
    companyId: string,
    entries: readonly TPostedEntry[],
  ): Promise<IJournalIssue[]> {
    // An entry amended on its own may have moved to another period of the year.
    const locked = await this.catalog.lockPeriods(
      tx,
      companyId,
      uniqueIds(entries.map(({ periodId }) => periodId)),
    );
    const periods = new Map(locked.map((period) => [period.id, period]));
    return mergeCancelBlockers(
      entries.map(({ id, entryNumber, status, periodId, sourceDocumentId }) => {
        const period = periods.get(periodId);
        if (period === undefined) {
          throw new Error(`The period of entry ${id} is not of its company`);
        }
        const hasSourceDocument = sourceDocumentId !== null;
        return {
          entryId: id,
          entryNumber,
          blockers: findAmendBlockers({ status, hasSourceDocument, period }),
        };
      }),
    );
  }

  /** "Lịch sử sửa" (QT-29): each entry as it was in the books, read before anything moves. */
  private async keepRevisions(
    tx: TTx,
    { companyId, actorId, at, reason }: IBatchCancelActor,
    entries: readonly TPostedEntry[],
  ): Promise<void> {
    await inBatches(entries, async (batch) => {
      const before = await this.readViews(
        tx,
        companyId,
        batch.map(({ id }) => id),
      );
      await this.revisions.recordCancellations(
        tx,
        batch.map((entry) => {
          const view = before.get(entry.id);
          if (view === undefined) {
            throw new Error(`The locked entry ${entry.id} could not be read`);
          }
          return { entry, before: view };
        }),
        { actorId, at, reason },
      );
    });
  }

  /** Of one batch: a view holds everything of its entry. */
  private async readViews(
    tx: TTx,
    companyId: string,
    entryIds: readonly string[],
  ): Promise<ReadonlyMap<string, IJournalEntry>> {
    const views = await tx.journalEntry.findMany({
      where: { companyId, id: { in: [...entryIds] } },
      select: ENTRY_VIEW_SELECT,
    });
    // One query for all of them: the lines go together, and back to their entries.
    const named = await this.postingNames.asPosted(
      tx,
      views.flatMap((view) => view.lines),
    );
    const lineById = new Map(named.map((line) => [line.id, line]));
    return new Map(
      views.map((view) => {
        const lines = view.lines.map((line) => lineById.get(line.id) ?? line);
        return [view.id, toJournalEntryView({ ...view, lines }, { canSeePayroll: true })];
      }),
    );
  }

  private async markCancelled(
    tx: TTx,
    { companyId, actorId, at, reason }: IBatchCancelActor,
    entryIds: readonly string[],
  ): Promise<void> {
    const moved = await tx.journalEntry.updateMany({
      where: { companyId, id: { in: [...entryIds] }, status: EJournalEntryStatus.Posted },
      data: {
        status: EJournalEntryStatus.Cancelled,
        cancelledById: actorId,
        cancelledAt: at,
        cancelReason: reason,
        updatedById: actorId,
        version: { increment: 1 },
      },
    });
    if (moved.count !== entryIds.length) {
      throw new Error(`Only ${moved.count} of ${entryIds.length} locked entries were cancelled`);
    }
  }

  /** "Cần xuất lại" (QT-41): only the entries MISA was given. Answers which they are. */
  private async markForReexport(
    tx: TTx,
    companyId: string,
    entryIds: readonly string[],
  ): Promise<ReadonlySet<string>> {
    const exported = await tx.misaExportEntry.findMany({
      where: { journalEntryId: { in: [...entryIds] } },
      distinct: ['journalEntryId'],
      select: { journalEntryId: true },
    });
    const exportedIds = exported.map(({ journalEntryId }) => journalEntryId);
    await tx.journalEntry.updateMany({
      where: { companyId, id: { in: exportedIds } },
      data: { needsMisaReexport: true },
    });
    return new Set(exportedIds);
  }

  /** Data-design section 6: a line per entry, as a single cancellation leaves. */
  private composeAudit(
    { companyId, reason }: IBatchCancelActor,
    { id, version, revisionCount }: TPostedEntry,
    trace: Record<string, unknown>,
    exportedIds: ReadonlySet<string>,
  ): IAuditEntry {
    return {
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
        ...trace,
        needsMisaReexport: exportedIds.has(id),
      },
    };
  }
}
