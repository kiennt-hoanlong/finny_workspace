import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ELedgerCheckWork, TLedgerCheckWork } from '../notifications/notification-kinds';
import { composeNightlyDay } from './balance-reconciliation.rules';
import { BalanceReconciliationService } from './balance-reconciliation.service';
import {
  INightlyRuns,
  LedgerCheckRunsService,
  systemClock,
  TClock,
} from './ledger-check-runs.service';
import { LedgerIntegrityCheckService } from './ledger-integrity-check.service';

/**
 * The work of 23:00 (FIN-13 system-jobs): for every company, inactive ones too since their books
 * still have to be right, the balances against the ledger (UC 4.13), then the checksums and the
 * numbers (QT-31 f). Each company has one pair of runs a day, so doing it again does nothing twice.
 */
@Injectable()
export class LedgerNightlyCheckService {
  private readonly logger = new Logger(LedgerNightlyCheckService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly runs: LedgerCheckRunsService,
    private readonly reconciliation: BalanceReconciliationService,
    private readonly integrity: LedgerIntegrityCheckService,
  ) {}

  /** Ends the runs a dead process left, at start-up as at the head of the night. */
  sweep(clock: TClock = systemClock): Promise<number> {
    return this.runs.sweep(clock());
  }

  /**
   * One company after another: what fails for one is told and does not stop the next. Stops before
   * the next company once `isStopping` answers true; the start-up after makes up the rest.
   */
  async run(clock: TClock = systemClock, isStopping = (): boolean => false): Promise<void> {
    await this.sweep(clock);
    const day = composeNightlyDay(clock());
    const companies = await this.prisma.company.findMany({
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    const failures: unknown[] = [];
    for (const { id } of companies) {
      if (isStopping()) {
        return;
      }
      try {
        await this.runCompany(id, day, clock);
      } catch (error) {
        // No run could be made, so there is none to mark: the job itself reports it.
        this.logger.error({ err: error, companyId: id }, 'The nightly check could not start');
        failures.push(error);
      }
    }
    if (failures.length > 0) {
      throw new Error(`The nightly check could not start for ${failures.length} companies`);
    }
  }

  private async runCompany(companyId: string, day: string, clock: TClock): Promise<void> {
    const started = await this.runs.startNightly(companyId, day, clock());
    if (started === null) {
      return;
    }
    const { reconciliation, integrity } = started;
    await this.runs.keepAlive([reconciliation.id, integrity.id], clock, async () => {
      await this.attempt(started, ELedgerCheckWork.Reconciliation, clock, () =>
        this.reconciliation.reconcile(reconciliation, clock),
      );
      await this.attempt(started, ELedgerCheckWork.IntegrityCheck, clock, () =>
        this.integrity.check(integrity, clock),
      );
    });
  }

  /** The two are apart: books that were changed are most likely to fail both, and each says so. */
  private async attempt(
    { reconciliation, integrity }: INightlyRuns,
    work: TLedgerCheckWork,
    clock: TClock,
    doWork: () => Promise<unknown>,
  ): Promise<void> {
    try {
      await doWork();
    } catch (error) {
      const isReconciliation = work === ELedgerCheckWork.Reconciliation;
      await this.runs.fail(
        {
          companyId: reconciliation.companyId,
          startedAt: reconciliation.startedAt,
          work,
          reconciliationRunIds: isReconciliation ? [reconciliation.id] : [],
          integrityRunIds: isReconciliation ? [] : [integrity.id],
        },
        error,
        clock(),
      );
    }
  }
}
