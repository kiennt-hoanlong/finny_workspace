import {
  EReconciliationRunKind,
  EReconciliationRunStatus,
  ELedgerIntegrityRunKind,
} from '@finny/shared';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';
import { isForeignKeyViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { ELedgerCheckWork, TLedgerCheckWork } from '../notifications/notification-kinds';
import { JobFailureService } from '../scheduler/job-failure.service';
import { RUN_LOST_AFTER_MS, RUN_PERIOD_KEY } from './balance-reconciliation.rules';
import { LedgerCheckNoticesService } from './ledger-check-notices.service';

const HEARTBEAT_MS = 30_000;

const { Running, Done, Failed } = EReconciliationRunStatus;

/** What the time is. A test runs a night of its own choosing; everything else, now. */
export type TClock = () => Date;
export const systemClock: TClock = () => new Date();

/** A run going on, as the service that does its work needs it. */
export interface ILedgerRun {
  id: string;
  companyId: string;
  startedAt: Date;
}

/** One night of one company: the comparison of the balances, then the check of the checksums. */
export interface INightlyRuns {
  reconciliation: ILedgerRun;
  integrity: ILedgerRun;
}

/** A run over one period, and who waits for it. */
export interface IPeriodRunAsk {
  companyId: string;
  periodId: string;
  actorId: string;
}

/** What a check of the checksums and the numbers went through. */
export interface IIntegrityCounts {
  entriesChecked: number;
  periodsChecked: number;
  findingCount: number;
}

/** Runs that end in failure together, told once. */
export interface IFailedRuns {
  companyId: string;
  startedAt: Date;
  /** `null`: someone asked for it and is told by the answer, so nobody gets a notice. */
  work: TLedgerCheckWork | null;
  reconciliationRunIds: string[];
  integrityRunIds: string[];
}

/** How the job mail and the audit log name the work (Bảng 3.1 row 19): "… của Mindra bị hỏng". */
const WORK_TITLES: Readonly<Record<TLedgerCheckWork, string>> = {
  [ELedgerCheckWork.Reconciliation]: 'đối soát số dư hằng đêm',
  [ELedgerCheckWork.IntegrityCheck]: 'so mã kiểm tra sổ hằng đêm',
  [ELedgerCheckWork.Recalculation]: 'tính lại số dư từ sổ',
};

/** Whom a comparison that failed is told as; `null` for the one of a person who waits for it. */
const RECONCILIATION_WORK: Readonly<Record<EReconciliationRunKind, TLedgerCheckWork | null>> = {
  [EReconciliationRunKind.Nightly]: ELedgerCheckWork.Reconciliation,
  [EReconciliationRunKind.PeriodLock]: null,
  [EReconciliationRunKind.Recalculation]: ELedgerCheckWork.Recalculation,
};

/** The sweep took the run for dead while it went on: it stops without writing anything. */
class LedgerRunStoppedError extends Error {
  constructor(runId: string) {
    super(`The run ${runId} is no longer running`);
    this.name = 'LedgerRunStoppedError';
  }
}

/** Of every error Prisma throws: they share no class of their own. */
const PRISMA_ERROR_PREFIX = 'PrismaClient';

/**
 * Kept on the run and in the audit log, which administrators read too. The message of a Prisma
 * error quotes the values of the query, amounts included: only its name and its code are kept.
 */
const describeError = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return 'Unknown error';
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return `${error.name} ${error.code}`;
  }
  return error.name.startsWith(PRISMA_ERROR_PREFIX)
    ? error.name
    : `${error.name}: ${error.message}`;
};

/**
 * The life of the runs of UC 4.13 and QT-31 f, whatever they look for: one nightly pair a day for a
 * company, a heartbeat while they go on, and an end. A run whose process died is found by its
 * heartbeat and ended here (data-design 5.9), so that none stays RUNNING for ever.
 */
@Injectable()
export class LedgerCheckRunsService {
  private readonly logger = new Logger(LedgerCheckRunsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notices: LedgerCheckNoticesService,
    private readonly jobFailures: JobFailureService,
  ) {}

  /**
   * The two runs of the night of `day`, or `null` when that night already has them: the unique index
   * on the company and the day decides, so two processes never both check one night.
   */
  async startNightly(companyId: string, day: string, at: Date): Promise<INightlyRuns | null> {
    const times = { scheduledFor: toDateColumn(day), startedAt: at, heartbeatAt: at };
    return this.prisma.$transaction(async (tx) => {
      const [reconciliation] = await tx.balanceReconciliationRun.createManyAndReturn({
        data: [{ companyId, kind: EReconciliationRunKind.Nightly, status: Running, ...times }],
        skipDuplicates: true,
        select: { id: true },
      });
      if (reconciliation === undefined) {
        return null;
      }
      const integrity = await tx.ledgerIntegrityRun.create({
        data: { companyId, kind: ELedgerIntegrityRunKind.Nightly, status: Running, ...times },
        select: { id: true },
      });
      return {
        reconciliation: { id: reconciliation.id, companyId, startedAt: at },
        integrity: { id: integrity.id, companyId, startedAt: at },
      };
    });
  }

  /**
   * The comparison a person asks for by locking a period (QT-55 d). The period may have gone since
   * the caller read it, its year deleted or given new dates: it is not found then.
   */
  async startPeriodLock(ask: IPeriodRunAsk, at: Date): Promise<ILedgerRun> {
    const { companyId, periodId, actorId } = ask;
    try {
      const { id } = await this.prisma.balanceReconciliationRun.create({
        data: {
          companyId,
          kind: EReconciliationRunKind.PeriodLock,
          status: Running,
          startedAt: at,
          heartbeatAt: at,
          periodId,
          triggeredById: actorId,
        },
        select: { id: true },
      });
      return { id, companyId, startedAt: at };
    } catch (error) {
      if (isForeignKeyViolation(error, RUN_PERIOD_KEY)) {
        throw new NotFoundException('Accounting period not found');
      }
      throw error;
    }
  }

  /** The check of one locked period a person asks for by "Kiểm tra sổ" (FIN-02 QT-22 g). */
  async startPeriodCheck(ask: IPeriodRunAsk, at: Date): Promise<ILedgerRun> {
    const { companyId, periodId, actorId } = ask;
    const { id } = await this.prisma.ledgerIntegrityRun.create({
      data: {
        companyId,
        kind: ELedgerIntegrityRunKind.Manual,
        status: Running,
        startedAt: at,
        heartbeatAt: at,
        periodId,
        triggeredById: actorId,
      },
      select: { id: true },
    });
    return { id, companyId, startedAt: at };
  }

  /** Does `work` with the heart of its runs beating. */
  async keepAlive<TResult>(
    runIds: readonly string[],
    clock: TClock,
    work: () => Promise<TResult>,
  ): Promise<TResult> {
    const timer = setInterval(() => {
      void this.beat(runIds, clock());
    }, HEARTBEAT_MS);
    timer.unref();
    try {
      return await work();
    } finally {
      clearInterval(timer);
    }
  }

  /**
   * Ends a comparison inside the transaction that wrote its lines. A run the sweep already ended
   * writes nothing: the whole transaction goes with it.
   */
  async finishReconciliation(
    tx: Prisma.TransactionClient,
    run: ILedgerRun,
    { discrepancyCount, at }: { discrepancyCount: number; at: Date },
  ): Promise<void> {
    const { count } = await tx.balanceReconciliationRun.updateMany({
      where: { id: run.id, status: Running },
      data: { status: Done, finishedAt: at, discrepancyCount },
    });
    if (count === 0) {
      throw new LedgerRunStoppedError(run.id);
    }
  }

  /** The same for a check of the checksums and the numbers. */
  async finishIntegrity(
    tx: Prisma.TransactionClient,
    run: ILedgerRun,
    { at, ...counts }: IIntegrityCounts & { at: Date },
  ): Promise<void> {
    const { count } = await tx.ledgerIntegrityRun.updateMany({
      where: { id: run.id, status: Running },
      data: { status: Done, finishedAt: at, ...counts },
    });
    if (count === 0) {
      throw new LedgerRunStoppedError(run.id);
    }
  }

  /**
   * Ends the runs as failed and tells the chief accountant and the administrators of the root
   * company (4.13 exception 2a), unless they were ended already or someone waits for the answer
   * (`IFailedRuns.work`). Never throws: the failure it is about must not hide behind another one,
   * and the sweep ends a run this could not.
   */
  async fail(runs: IFailedRuns, error: unknown, at: Date): Promise<boolean> {
    const { companyId, work } = runs;
    this.logger.error({ err: error, companyId, work }, 'A run over the books failed');
    try {
      const failed = await this.prisma.$transaction(async (tx) => {
        const end = { status: Failed, finishedAt: at, errorMessage: describeError(error) };
        const { count: reconciliations } = await tx.balanceReconciliationRun.updateMany({
          where: { id: { in: runs.reconciliationRunIds }, status: Running },
          data: end,
        });
        const { count: checks } = await tx.ledgerIntegrityRun.updateMany({
          where: { id: { in: runs.integrityRunIds }, status: Running },
          data: end,
        });
        return reconciliations + checks === 0
          ? null
          : {
              noticeIds: work === null ? [] : await this.notices.recordRunFailed(tx, runs, work),
              companyName: await this.notices.findCompanyName(tx, companyId),
            };
      });
      if (failed === null) {
        return false;
      }
      if (work === null) {
        return true;
      }
      this.notices.dispatch(failed.noticeIds);
      const title = `${WORK_TITLES[work]} của ${failed.companyName}`;
      await this.jobFailures.record(work, new Error(describeError(error)), title);
      return true;
    } catch (failure) {
      this.logger.error({ err: failure, companyId, work }, 'Could not end a failed run');
      return false;
    }
  }

  /**
   * Ends the runs whose heart stopped 15 minutes ago. At start-up, at the head of the nightly job,
   * and for one company when its recalculation is refused because of one. Answers how many it ended.
   */
  async sweep(at: Date, companyId?: string): Promise<number> {
    const lost = {
      companyId,
      status: Running,
      heartbeatAt: { lt: new Date(at.getTime() - RUN_LOST_AFTER_MS) },
    };
    const [reconciliations, checks] = await Promise.all([
      this.prisma.balanceReconciliationRun.findMany({
        where: lost,
        select: { id: true, companyId: true, kind: true, startedAt: true },
      }),
      this.prisma.ledgerIntegrityRun.findMany({
        where: lost,
        select: { id: true, companyId: true, kind: true, startedAt: true },
      }),
    ]);
    const groups = new Map<string, IFailedRuns>();
    const groupOf = (runCompanyId: string, startedAt: Date, work: TLedgerCheckWork | null) => {
      const isNightly = work !== null && work !== ELedgerCheckWork.Recalculation;
      const key = `${runCompanyId}|${startedAt.toISOString()}|${isNightly ? 'NIGHTLY' : work}`;
      const group = groups.get(key) ?? {
        companyId: runCompanyId,
        startedAt,
        work,
        reconciliationRunIds: [],
        integrityRunIds: [],
      };
      groups.set(key, group);
      return group;
    };
    // The comparison first: the pair of one night is told as the comparison that did not end.
    reconciliations.forEach(({ id, companyId: ofCompany, kind, startedAt }) => {
      groupOf(ofCompany, startedAt ?? at, RECONCILIATION_WORK[kind]).reconciliationRunIds.push(id);
    });
    checks.forEach(({ id, companyId: ofCompany, kind, startedAt }) => {
      const work = kind === ELedgerIntegrityRunKind.Manual ? null : ELedgerCheckWork.IntegrityCheck;
      groupOf(ofCompany, startedAt, work).integrityRunIds.push(id);
    });
    let ended = 0;
    for (const group of groups.values()) {
      if (await this.fail(group, new Error('Its process stopped before it ended'), at)) {
        ended += 1;
      }
    }
    return ended;
  }

  private async beat(runIds: readonly string[], at: Date): Promise<void> {
    const alive = {
      where: { id: { in: [...runIds] }, status: Running },
      data: { heartbeatAt: at },
    };
    try {
      await this.prisma.balanceReconciliationRun.updateMany(alive);
      await this.prisma.ledgerIntegrityRun.updateMany(alive);
    } catch (error) {
      this.logger.warn({ err: error }, 'A heartbeat of a run over the books was missed');
    }
  }
}
