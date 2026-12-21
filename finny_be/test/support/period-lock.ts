import { randomUUID } from 'node:crypto';
import { EAuditSource } from '@finny/shared';
import { AuditLogService } from '../../src/modules/audit-log/audit-log.service';
import {
  DocumentSequenceLockService,
  IPeriodSequence,
} from '../../src/modules/journal/document-sequence-lock.service';
import {
  IPeriodAsk,
  IPeriodLockConditions,
  PeriodLockService,
} from '../../src/modules/journal/period-lock.service';
import { ITestApp } from './app';
import { IClerk } from './journal-books';

export type TLockAnswer =
  | { locked: false; conditions: IPeriodLockConditions }
  | { locked: true; at: Date; checksum: string; sequences: IPeriodSequence[] };

/** Carries the conditions out of the transaction they undo. */
class PeriodNotLockableError extends Error {
  constructor(readonly conditions: IPeriodLockConditions) {
    super('A condition of QT-66 is not met');
  }
}

export const periodAskOf = (clerk: IClerk, periodId: string): IPeriodAsk => ({
  companyId: clerk.companyId,
  periodId,
  actorId: clerk.userId,
  audit: {
    source: EAuditSource.User,
    actorId: clerk.userId,
    companyId: clerk.companyId,
    ip: null,
    userAgent: null,
    traceId: randomUUID(),
    runBy: null,
  },
});

/**
 * The second step of "Khóa kỳ" as FIN-02 will write it, without what is its own (the history, the
 * other conditions, the notice): the period first, in a transaction that is READ COMMITTED.
 */
export const lockPeriodAfter = async (
  app: ITestApp,
  { companyId, periodId, actorId, audit }: IPeriodAsk,
  runId: string,
): Promise<TLockAnswer> => {
  const periods = app.get(PeriodLockService);
  const at = new Date();
  try {
    return await app.prisma.$transaction(
      async (tx) => {
        const { count } = await tx.accountingPeriod.updateMany({
          where: { id: periodId, companyId, status: 'OPEN' },
          data: { status: 'LOCKED', lockedAt: at, lockedById: actorId },
        });
        if (count === 0) {
          throw new Error('The period is locked already');
        }
        const conditions = await periods.readConditions(tx, { companyId, periodId, runId });
        if (!conditions.isMet) {
          throw new PeriodNotLockableError(conditions);
        }
        const checksum = await periods.computeChecksum(tx, companyId, periodId);
        await tx.accountingPeriod.update({
          where: { id: periodId },
          data: { ledgerHash: checksum },
        });
        const { sequences, auditEntries } = await app
          .get(DocumentSequenceLockService)
          .close(tx, { companyId, periodId }, at);
        await app.get(AuditLogService).record(tx, audit, auditEntries);
        return { locked: true as const, at, checksum, sequences };
      },
      { timeout: 20_000 },
    );
  } catch (error) {
    if (error instanceof PeriodNotLockableError) {
      return { locked: false, conditions: error.conditions };
    }
    throw error;
  }
};

/** Both steps: the comparison, then the locking. */
export const lockPeriod = async (app: ITestApp, ask: IPeriodAsk): Promise<TLockAnswer> => {
  const { runId } = await app.get(PeriodLockService).reconcile(ask);
  return lockPeriodAfter(app, ask, runId);
};

/** "Mở lại kỳ", as far as it touches FIN-13. */
export const reopenPeriod = async (
  app: ITestApp,
  { companyId, periodId, audit }: IPeriodAsk,
): Promise<IPeriodSequence[]> =>
  app.prisma.$transaction(async (tx) => {
    await tx.accountingPeriod.updateMany({
      where: { id: periodId, companyId, status: 'LOCKED' },
      data: { status: 'OPEN', lockedAt: null, lockedById: null, ledgerHash: null },
    });
    const { sequences, auditEntries } = await app
      .get(DocumentSequenceLockService)
      .reopen(tx, { companyId, periodId });
    await app.get(AuditLogService).record(tx, audit, auditEntries);
    return sequences;
  });
