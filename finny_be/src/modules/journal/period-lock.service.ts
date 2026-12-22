import {
  ECashFlowClassification,
  EJournalEntryStatus,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  ILedgerIncident,
  ON_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { LockStatus, Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { BalanceReconciliationService } from './balance-reconciliation.service';
import {
  IPeriodRunAsk,
  LedgerCheckRunsService,
  systemClock,
  TClock,
} from './ledger-check-runs.service';
import { LedgerIncidentsService } from './ledger-incidents.service';
import { LedgerIntegrityCheckService } from './ledger-integrity-check.service';
import { findPeriodChange, IPeriodChange, IPeriodWindow } from './period-changes.rules';
import { readPeriodChecksum, recomputePeriodChecksum } from './period-checksum';

type TTx = Prisma.TransactionClient;

/** Someone waits for the answer (FIN-02 2.3 row 11 gives the whole locking 30 seconds). */
const PATIENCE_MS = 10_000;

export interface IPeriodAsk extends IPeriodRunAsk {
  audit: IAuditContext;
}

/** What FIN-13 says of the conditions of FIN-02 QT-66. The period can be locked on `true`. */
export interface IPeriodLockConditions {
  isMet: boolean;
  /** b: the drafts with a posting date in the period. */
  draftCount: number;
  /** d: the run asked for ended, and was one of this period. */
  isReconciled: boolean;
  /** d: the balances it found off in the period or before it, marked by a person or not. */
  discrepancyCount: number;
  /** h: the tampering incidents nobody has resolved. */
  openIncidents: ILedgerIncident[];
}

/** An entry between two locks of a period, for the notice of FIN-02 QT-22 e. */
export interface IChangedEntry extends IPeriodChange {
  journalEntryId: string;
  entryNumber: string | null;
}

export const EPeriodCheckResult = {
  Matched: 'MATCHED',
  /** The books were changed outside Finny: an incident is open. */
  Changed: 'CHANGED',
  /** The check did not end: ask again. */
  Failed: 'FAILED',
} as const;

export type TPeriodCheckResult = (typeof EPeriodCheckResult)[keyof typeof EPeriodCheckResult];

/**
 * What FIN-13 does for FIN-02 when a period is locked, opened again or checked (fin02-needs C1 to
 * C5, C12, C13, C15); the sequences of document numbers are of `DocumentSequenceLockService`.
 *
 * Locking takes two steps. `reconcile` first, outside any transaction. Then one transaction, READ
 * COMMITTED, whose first statement moves the row of the period from OPEN to LOCKED with a
 * conditional `updateMany`: every write of an entry holds that row FOR SHARE until it ends, so from
 * there on the period holds still. `readConditions`, `computeChecksum` and the rest come after it,
 * and a condition not met throws, which opens the period again. `prisma.serializable` does not do:
 * it reads from before the row was held, and would lock a period over an entry saved meanwhile.
 */
@Injectable()
export class PeriodLockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runs: LedgerCheckRunsService,
    private readonly reconciliation: BalanceReconciliationService,
    private readonly integrity: LedgerIntegrityCheckService,
    private readonly incidents: LedgerIncidentsService,
  ) {}

  /**
   * C2, QT-55 d: compares the balances of the company with its ledger as "Khóa kỳ" is pressed.
   * Answers the run, which `readConditions` then looks at, whether it ended or failed.
   */
  async reconcile(ask: IPeriodAsk, clock: TClock = systemClock): Promise<{ runId: string }> {
    const run = await this.runs.startPeriodLock(ask, clock());
    const { companyId, startedAt } = run;
    try {
      await this.runs.keepAlive([run.id], clock, () =>
        this.reconciliation.reconcile(run, clock, { audit: ask.audit, patienceMs: PATIENCE_MS }),
      );
    } catch (error) {
      const failed = { reconciliationRunIds: [run.id], integrityRunIds: [] };
      await this.runs.fail({ companyId, startedAt, work: null, ...failed }, error, clock());
    }
    return { runId: run.id };
  }

  /**
   * C1, C3 and C3b: all of them at once, as the dialog shows them. `runId` `null`: no run was made
   * (FIN-02's weekly reminder); the drafts and the incidents are read, and (d) is not met.
   */
  async readConditions(
    tx: TTx,
    { companyId, periodId, runId }: { companyId: string; periodId: string; runId: string | null },
  ): Promise<IPeriodLockConditions> {
    const { startDate } = await this.findPeriod(tx, companyId, periodId);
    const draftCount = await tx.journalEntry.count({
      where: { companyId, periodId, status: EJournalEntryStatus.Draft },
    });
    const run =
      runId === null
        ? null
        : await tx.balanceReconciliationRun.findFirst({
            where: { id: runId, companyId, periodId, kind: EReconciliationRunKind.PeriodLock },
            select: {
              status: true,
              _count: {
                select: { discrepancies: { where: { period: { startDate: { lte: startDate } } } } },
              },
            },
          });
    const isReconciled = run?.status === EReconciliationRunStatus.Done;
    const discrepancyCount = run?._count.discrepancies ?? 0;
    const openIncidents = await this.incidents.findOpen(tx, companyId);
    return {
      isMet:
        draftCount === 0 && isReconciled && discrepancyCount === 0 && openIncidents.length === 0,
      draftCount,
      isReconciled,
      discrepancyCount,
      openIncidents,
    };
  }

  /** C4, QT-31 b: what `accounting_periods.ledgerHash` keeps. An empty period has one too. */
  async computeChecksum(tx: TTx, companyId: string, periodId: string): Promise<string> {
    const period = await this.findPeriod(tx, companyId, periodId);
    return readPeriodChecksum(tx, companyId, period);
  }

  /**
   * FIN-02 QT-22 g, h, "Kiểm tra sổ": the same checksum, each entry's own worked out again from
   * its rows, so that a line changed outside Finny shows. Compared with what the lock kept.
   */
  async recomputeChecksum(tx: TTx, companyId: string, periodId: string): Promise<string> {
    const period = await this.findPeriod(tx, companyId, periodId);
    return recomputePeriodChecksum(tx, companyId, period);
  }

  /**
   * C5, FIN-02 QT-22 e: the entries added to the period, amended or cancelled between two locks of
   * it, by entry number. Those an amendment moved into it or out of it are among the amended.
   */
  async findChangedEntries(
    tx: TTx,
    companyId: string,
    window: IPeriodWindow,
  ): Promise<IChangedEntry[]> {
    const { periodId, from } = window;
    const entries = await tx.journalEntry.findMany({
      where: {
        companyId,
        AND: [
          { OR: [{ periodId }, { revisions: { some: { previousPeriodId: periodId } } }] },
          { OR: [{ postedAt: { gt: from } }, { revisions: { some: { editedAt: { gt: from } } } }] },
        ],
      },
      orderBy: [{ fiscalYearId: 'asc' }, { entryNumberSeq: 'asc' }],
      select: {
        id: true,
        entryNumber: true,
        periodId: true,
        postedAt: true,
        revisions: {
          orderBy: { revisionNo: 'asc' },
          select: { kind: true, editedAt: true, previousPeriodId: true, previousPostedAt: true },
        },
      },
    });
    return entries.flatMap(({ id, entryNumber, ...timeline }) => {
      const change = findPeriodChange(timeline, window);
      return change === null ? [] : [{ journalEntryId: id, entryNumber, ...change }];
    });
  }

  /** C12, FIN-02 QT-92: the cash lines still "Chưa phân loại", money in and out added up. */
  async readUnclassifiedCash(
    tx: TTx,
    companyId: string,
    periodId: string,
  ): Promise<{ lineCount: number; amount: number }> {
    const { _count, _sum } = await tx.cashFlowLine.aggregate({
      where: {
        companyId,
        classification: ECashFlowClassification.Unclassified,
        journalEntry: { periodId, status: { in: [...ON_BOOK_ENTRY_STATUSES] } },
      },
      _count: { _all: true },
      _sum: { amount: true },
    });
    return { lineCount: _count._all, amount: _sum.amount?.toNumber() ?? 0 };
  }

  /**
   * C15, FIN-02 QT-17 e: the stored files attached to entries of the period and to no other. One
   * taken off an entry counts for it no more.
   */
  async findFilesOfPeriodOnly(tx: TTx, companyId: string, periodId: string): Promise<string[]> {
    const attached = { detachedAt: null } satisfies Prisma.JournalEntryAttachmentWhereInput;
    const files = await tx.storedFile.findMany({
      where: {
        journalEntryAttachments: {
          some: { ...attached, journalEntry: { companyId, periodId } },
          none: { ...attached, journalEntry: { periodId: { not: periodId } } },
        },
      },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    return files.map(({ id }) => id);
  }

  /**
   * C13, FIN-02 QT-22 g: "Kiểm tra sổ". The checksum of a locked period and those of its entries,
   * worked out again from what the books hold now. A difference opens an incident and tells the
   * CEO, as a night that finds it does, unless one of its type is open. `null`: the period has no
   * checksum, being open again.
   */
  async checkBooks(
    ask: IPeriodAsk,
    clock: TClock = systemClock,
  ): Promise<{ runId: string; result: TPeriodCheckResult } | null> {
    const { companyId, periodId, actorId, audit } = ask;
    const sealed = await this.prisma.accountingPeriod.count({
      where: { id: periodId, companyId, status: LockStatus.LOCKED, ledgerHash: { not: null } },
    });
    if (sealed === 0) {
      return null;
    }
    const run = await this.runs.startPeriodCheck(ask, clock());
    try {
      const findingCount = await this.runs.keepAlive([run.id], clock, () =>
        this.integrity.check(run, clock, { periodId, actorId, audit, patienceMs: PATIENCE_MS }),
      );
      const result = findingCount === 0 ? EPeriodCheckResult.Matched : EPeriodCheckResult.Changed;
      return { runId: run.id, result };
    } catch (error) {
      const failed = { reconciliationRunIds: [], integrityRunIds: [run.id] };
      const { startedAt } = run;
      await this.runs.fail({ companyId, startedAt, work: null, ...failed }, error, clock());
      return { runId: run.id, result: EPeriodCheckResult.Failed };
    }
  }

  private findPeriod(
    tx: TTx,
    companyId: string,
    periodId: string,
  ): Promise<{ id: string; startDate: Date }> {
    return tx.accountingPeriod.findFirstOrThrow({
      where: { id: periodId, companyId },
      select: { id: true, startDate: true },
    });
  }
}
