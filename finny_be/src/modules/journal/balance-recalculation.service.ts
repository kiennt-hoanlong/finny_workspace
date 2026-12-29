import {
  DISCREPANCY_NOTE_MAX_LENGTH,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyStatus,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  IRecalculateBalancesInput,
  IReconciliationRun,
} from '@finny/shared';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireText } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { ELedgerCheckWork } from '../notifications/notification-kinds';
import { ACCOUNT_ROW_KEY, IBalanceTurnover } from './balance-comparison.rules';
import { BalanceComparisonService } from './balance-comparison.service';
import { BalanceDiscrepancyLinesService } from './balance-discrepancy-lines.service';
import { BalanceReconciliationReadService } from './balance-reconciliation-read.service';
import { reconciliationErrors } from './balance-reconciliation.errors';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerCheckNoticesService } from './ledger-check-notices.service';
import {
  ILedgerRun,
  LedgerCheckRunsService,
  systemClock,
  TClock,
} from './ledger-check-runs.service';
import { LedgerIncidentsService } from './ledger-incidents.service';
import { retryWhileBusy } from './ledger-retry';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';

type TTx = Prisma.TransactionClient;

/** Who asked for a recalculation, and why. */
interface IRecalculationAsk {
  actorId: string;
  note: string;
  audit: IAuditContext;
}

/** A balance as it was and as the ledger gives it: the log keeps both (data-design section 6). */
const describeRows = (
  rows: readonly IBalanceTurnover[],
  side: 'stored' | 'recomputed',
): Prisma.InputJsonArray =>
  rows.map((row) => ({
    periodId: row.periodId,
    accountId: row.accountId,
    ...(row.partyKey === ACCOUNT_ROW_KEY ? {} : { partyKey: row.partyKey }),
    currencyCode: row.currencyCode,
    debit: row[`${side}Debit`].toNumber(),
    credit: row[`${side}Credit`].toNumber(),
    foreignDebit: row[`${side}ForeignDebit`].toNumber(),
    foreignCredit: row[`${side}ForeignCredit`].toNumber(),
  }));

/**
 * "Tính lại số dư từ sổ" (UC 4.13, QT-76, route 7.5): the balances of every period, locked ones
 * too, made again from the lines of the ledger. The answer does not wait for it: the run is made
 * first, and the work goes on in this process with a heartbeat.
 */
@Injectable()
export class BalanceRecalculationService implements OnModuleDestroy {
  private readonly going = new Set<Promise<void>>();

  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly runs: LedgerCheckRunsService,
    private readonly comparison: BalanceComparisonService,
    private readonly lines: BalanceDiscrepancyLinesService,
    private readonly incidents: LedgerIncidentsService,
    private readonly notices: LedgerCheckNoticesService,
    private readonly reads: BalanceReconciliationReadService,
  ) {}

  /** Lets the recalculations going on end before the process does. */
  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.going);
  }

  /** Answers the run, `RUNNING`; the screen then asks for it until it has ended. */
  async start(
    user: IAuthUser,
    input: IRecalculateBalancesInput,
    audit: IAuditContext,
    clock: TClock = systemClock,
  ): Promise<IReconciliationRun> {
    const companyId = workingCompanyOf(user);
    const ask: IRecalculationAsk = {
      actorId: user.id,
      note: requireText('note', input.note, DISCREPANCY_NOTE_MAX_LENGTH),
      audit,
    };
    const run =
      (await this.open(companyId, ask, clock)) ??
      // The one in the way may be of a process that died: end it, and take its place.
      ((await this.runs.sweep(clock(), companyId)) > 0
        ? await this.open(companyId, ask, clock)
        : null);
    if (run === null) {
      throw reconciliationErrors.recalculationRunning();
    }
    const answer = await this.reads.readRun(companyId, run.id);
    const work = this.work(run, ask, clock).finally(() => this.going.delete(work));
    this.going.add(work);
    return answer;
  }

  /**
   * `null`: another recalculation of the company is going on. The partial unique index says so, so
   * two presses at once make one run (rule-matrix section 3, pair 10).
   */
  private open(
    companyId: string,
    { actorId, note, audit }: IRecalculationAsk,
    clock: TClock,
  ): Promise<ILedgerRun | null> {
    return this.ledger.run(companyId, { audit, holdBooks: false }, async (tx) => {
      await this.assertCompanyActive(tx, companyId);
      await this.assertNoIncident(tx, companyId);
      const at = clock();
      const [created] = await tx.balanceReconciliationRun.createManyAndReturn({
        data: [
          {
            companyId,
            kind: EReconciliationRunKind.Recalculation,
            status: EReconciliationRunStatus.Running,
            startedAt: at,
            heartbeatAt: at,
            triggeredById: actorId,
            note,
          },
        ],
        skipDuplicates: true,
        select: { id: true },
      });
      return created === undefined
        ? { result: null, auditEntries: [] }
        : {
            result: { id: created.id, companyId, startedAt: at },
            auditEntries: [
              {
                action: EAuditAction.Create,
                objectType: EAuditObjectType.BalanceReconciliationRun,
                module: EAuditModule.Fin13,
                objectId: created.id,
                companyId,
                after: { kind: EReconciliationRunKind.Recalculation, note },
              },
            ],
          };
    });
  }

  /** Never throws: nobody waits for it. A failure leaves every balance as it was (QT-76 d). */
  private async work(run: ILedgerRun, ask: IRecalculationAsk, clock: TClock): Promise<void> {
    try {
      await this.runs.keepAlive([run.id], clock, () =>
        retryWhileBusy(() => this.recalculate(run, ask, clock)),
      );
    } catch (error) {
      await this.runs.fail(
        {
          companyId: run.companyId,
          startedAt: run.startedAt,
          work: ELedgerCheckWork.Recalculation,
          reconciliationRunIds: [run.id],
          integrityRunIds: [],
        },
        error,
        clock(),
      );
    }
  }

  /** All of it in one transaction that holds the books: nobody reads balances half made. */
  private recalculate(run: ILedgerRun, ask: IRecalculationAsk, clock: TClock): Promise<void> {
    const { companyId } = run;
    const { actorId, note, audit } = ask;
    return this.ledger.run(companyId, { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS }, async (tx) => {
      await this.assertNoIncident(tx, companyId);
      const at = clock();
      const changed = await this.comparison.rebuild(tx, companyId, at);
      const closed = await this.lines.closeAll(tx, run, at);
      const left = await this.comparison.compare(tx, {
        companyId,
        day: calendarDateOf(run.startedAt),
      });
      const found = await this.lines.record(tx, run, left);
      await this.runs.finishReconciliation(tx, run, { discrepancyCount: left.length, at });
      const recalculated = await this.notices.recordRecalculated(tx, {
        companyId,
        actorId,
        at,
        remainingCount: left.length,
      });
      const discrepancies =
        left.length === 0
          ? []
          : await this.notices.recordDiscrepancies(tx, {
              companyId,
              startedAt: run.startedAt,
              discrepancyCount: left.length,
              periodIds: left.map(({ periodId }) => periodId),
              tellDirector: false,
            });
      return {
        result: undefined,
        auditEntries: [
          {
            action: EAuditAction.ConfirmDifference,
            objectType: EAuditObjectType.BalanceReconciliationRun,
            module: EAuditModule.Fin13,
            objectId: run.id,
            companyId,
            before: { balances: describeRows(changed, 'stored') },
            after: { note, balances: describeRows(changed, 'recomputed') },
          },
          ...closed,
          ...found,
        ],
        noticeIds: [...recalculated, ...discrepancies],
      };
    });
  }

  /** UC 4.13, 11a: balances made again from books someone changed would hide the change. */
  private async assertNoIncident(tx: TTx, companyId: string): Promise<void> {
    const [incident] = await this.incidents.findOpen(tx, companyId);
    if (incident !== undefined) {
      throw reconciliationErrors.incidentOpen(
        incident.checkType,
        incident.period.startDate.slice(0, 7),
      );
    }
  }

  private async assertCompanyActive(tx: TTx, companyId: string): Promise<void> {
    const { status } = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { status: true },
    });
    if (status !== ECompanyStatus.Active) {
      throw journalEntryErrors.companyInactive();
    }
  }
}
