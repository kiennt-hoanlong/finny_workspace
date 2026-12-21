import { EAuditSource, EDiscrepancyStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { BalanceComparisonService } from './balance-comparison.service';
import { BalanceDiscrepancyLinesService } from './balance-discrepancy-lines.service';
import { LedgerCheckNoticesService } from './ledger-check-notices.service';
import { ILedgerRun, LedgerCheckRunsService, TClock } from './ledger-check-runs.service';
import { retryWhileBusy } from './ledger-retry';
import { readLedgerSnapshot } from './ledger-snapshot';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';

/** How a run a person waits for differs from the one of the night. */
export interface IReconcileOptions {
  /** Who the lines found and closed are written down to. */
  audit: IAuditContext;
  /** How long it waits for the books before it fails. */
  patienceMs: number;
}

/** The comparison of the balances kept with the ledger, for a run already made (data-design 5.9). */
@Injectable()
export class BalanceReconciliationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerWriteService,
    private readonly runs: LedgerCheckRunsService,
    private readonly comparison: BalanceComparisonService,
    private readonly lines: BalanceDiscrepancyLinesService,
    private readonly notices: LedgerCheckNoticesService,
  ) {}

  /**
   * Compares every balance in one snapshot, which holds nobody up, then again the accounts found off
   * with the books held: only what is off both times gets a line. The same comparison closes the
   * open lines of earlier runs that agree now, and ends the run. Throws when the run cannot be
   * ended; the caller marks it failed.
   */
  async reconcile(run: ILedgerRun, clock: TClock, options?: IReconcileOptions): Promise<void> {
    const { companyId } = run;
    const day = calendarDateOf(run.startedAt);
    const candidates = await readLedgerSnapshot(this.prisma, (tx) =>
      this.comparison.compare(tx, { companyId, day }),
    );
    const suspectIds = candidates.map(({ accountId }) => accountId);
    const audit = options?.audit ?? composeSystemAuditContext(EAuditSource.Schedule);
    await retryWhileBusy(
      () =>
        this.ledger.run(companyId, { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS }, async (tx) => {
          const open = await tx.balanceDiscrepancy.findMany({
            where: { companyId, status: EDiscrepancyStatus.Open },
            distinct: ['accountId'],
            select: { accountId: true },
          });
          const accountIds = [
            ...new Set([...suspectIds, ...open.map(({ accountId }) => accountId)]),
          ];
          const mismatches =
            accountIds.length === 0
              ? []
              : await this.comparison.compare(tx, { companyId, day, accountIds });
          const at = clock();
          const closed = await this.lines.closeAgreed(tx, run, mismatches, at);
          const found = await this.lines.record(tx, run, mismatches);
          await this.runs.finishReconciliation(tx, run, {
            discrepancyCount: mismatches.length,
            at,
          });
          return {
            result: undefined,
            auditEntries: [...closed, ...found],
            noticeIds:
              mismatches.length === 0
                ? []
                : await this.notices.recordDiscrepancies(tx, {
                    companyId,
                    startedAt: run.startedAt,
                    discrepancyCount: mismatches.length,
                    periodIds: mismatches.map(({ periodId }) => periodId),
                    tellDirector: true,
                  }),
          };
        }),
      { patienceMs: options?.patienceMs },
    );
  }
}
