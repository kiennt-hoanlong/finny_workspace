import { randomUUID } from 'node:crypto';
import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import {
  composeDiscrepancyKey,
  IBalanceMismatch,
  IComparedAmount,
  IComparedBalance,
  IForeignComparison,
} from './balance-comparison.rules';
import { computeDifference } from './balance-reconciliation.rules';
import { ILedgerRun } from './ledger-check-runs.service';

type TTx = Prisma.TransactionClient;

const FOREIGN_DECIMALS = 2;

/** How a run closes the lines of the runs before it. A person closes them with `MANUAL`. */
type TRunResolution =
  typeof EDiscrepancyResolution.Auto | typeof EDiscrepancyResolution.Recalculation;

const toJsonPair = ({ stored, recomputed }: IComparedAmount, decimals: number) => ({
  stored: stored.toFixed(decimals),
  recomputed: recomputed.toFixed(decimals),
});

const toJsonBalance = ({ debit, credit, closing }: IComparedBalance, decimals: number) => ({
  debit: toJsonPair(debit, decimals),
  credit: toJsonPair(credit, decimals),
  closing: toJsonPair(closing, decimals),
});

const toJsonDetail = (detail: readonly IForeignComparison[]): Prisma.InputJsonArray =>
  detail.map(({ currencyCode, dong, foreign }) => ({
    currencyCode,
    dong: toJsonBalance(dong, 0),
    foreign: toJsonBalance(foreign, FOREIGN_DECIMALS),
  }));

/** The lines of a run, written and closed inside the transaction that ends it. */
@Injectable()
export class BalanceDiscrepancyLinesService {
  /** One line for each balance off, with its line in the audit log (data-design section 6). */
  async record(
    tx: TTx,
    run: ILedgerRun,
    mismatches: readonly IBalanceMismatch[],
  ): Promise<IAuditEntry[]> {
    const rows = mismatches.map((mismatch) => ({ id: randomUUID(), mismatch }));
    await tx.balanceDiscrepancy.createMany({
      data: rows.map(({ id, mismatch }) => ({
        id,
        runId: run.id,
        companyId: run.companyId,
        periodId: mismatch.periodId,
        accountId: mismatch.accountId,
        partnerId: mismatch.partnerId,
        employeeId: mismatch.employeeId,
        partyKey: mismatch.partyKey,
        mismatchedFields: mismatch.mismatchedFields,
        storedDebit: mismatch.debit.stored,
        recomputedDebit: mismatch.debit.recomputed,
        storedCredit: mismatch.credit.stored,
        recomputedCredit: mismatch.credit.recomputed,
        storedClosing: mismatch.closing.stored,
        recomputedClosing: mismatch.closing.recomputed,
        foreignDetail:
          mismatch.foreignDetail.length === 0
            ? Prisma.DbNull
            : toJsonDetail(mismatch.foreignDetail),
        status: EDiscrepancyStatus.Open,
      })),
    });
    return rows.map(({ id, mismatch }) => ({
      action: EAuditAction.Create,
      objectType: EAuditObjectType.BalanceDiscrepancy,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId: run.companyId,
      after: {
        runId: run.id,
        periodId: mismatch.periodId,
        accountId: mismatch.accountId,
        partnerId: mismatch.partnerId,
        employeeId: mismatch.employeeId,
        mismatchedFields: mismatch.mismatchedFields,
        difference: computeDifference(mismatch),
      },
    }));
  }

  /** QT-58 c: the open lines of earlier runs whose balance this run no longer finds off. */
  async closeAgreed(
    tx: TTx,
    run: ILedgerRun,
    mismatches: readonly IBalanceMismatch[],
    at: Date,
  ): Promise<IAuditEntry[]> {
    const open = await tx.balanceDiscrepancy.findMany({
      where: { companyId: run.companyId, status: EDiscrepancyStatus.Open, runId: { not: run.id } },
      select: { id: true, periodId: true, accountId: true, partyKey: true },
    });
    const stillOff = new Set(mismatches.map(composeDiscrepancyKey));
    const agreed = open.filter((line) => !stillOff.has(composeDiscrepancyKey(line)));
    const lineIds = agreed.map(({ id }) => id);
    return this.close(tx, run, EDiscrepancyResolution.Auto, at, { id: { in: lineIds } });
  }

  /** QT-58 b, QT-76: a recalculation closes every open line of the company. */
  closeAll(tx: TTx, run: ILedgerRun, at: Date): Promise<IAuditEntry[]> {
    return this.close(tx, run, EDiscrepancyResolution.Recalculation, at, {
      runId: { not: run.id },
    });
  }

  /**
   * Only a line still open: one a person marks at the same moment is closed once, by whichever of
   * the two reached it first (rule-matrix section 3, pair 9).
   */
  private async close(
    tx: TTx,
    run: ILedgerRun,
    resolution: TRunResolution,
    at: Date,
    lines: Prisma.BalanceDiscrepancyWhereInput,
  ): Promise<IAuditEntry[]> {
    const closed = await tx.balanceDiscrepancy.updateManyAndReturn({
      where: { ...lines, companyId: run.companyId, status: EDiscrepancyStatus.Open },
      data: {
        status: EDiscrepancyStatus.Resolved,
        resolution,
        resolvedAt: at,
        closedByRunId: run.id,
      },
      select: { id: true },
    });
    return closed.map(({ id }) => ({
      action: EAuditAction.Update,
      objectType: EAuditObjectType.BalanceDiscrepancy,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId: run.companyId,
      before: { status: EDiscrepancyStatus.Open },
      after: { status: EDiscrepancyStatus.Resolved, resolution, closedByRunId: run.id },
    }));
  }
}
