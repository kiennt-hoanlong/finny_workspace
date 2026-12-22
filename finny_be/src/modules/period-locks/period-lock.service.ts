import {
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  EAuditModule,
  ELockStatus,
  EPeriodLockAction,
  EPermissionAction,
  hasPermission,
  IPeriodLockInput,
  IPeriodLockPreview,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isSerializationFailure } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { pauseBeforeRetry } from '../../database/retry';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { DocumentSequenceLockService } from '../journal/document-sequence-lock.service';
import {
  IChangedEntry,
  PeriodLockService as LedgerPeriodLockService,
} from '../journal/period-lock.service';
import { TPeriodLedgerChange } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { areConditionsMet, composeLockConditions } from './lock-conditions.rules';
import { PeriodFactsService } from './period-facts.service';
import { PeriodListService, periodCompanyOf } from './period-list.service';
import { periodLockRefusal } from './period-lock.errors';
import { monthOf } from './period-lock.rules';
import {
  composePeriodEntry,
  composeYearStatusEntry,
  IAccountingPeriodListRow,
  TPeriodRow,
  toDayOf,
} from './period-lock.view';
import { PeriodNoticesService } from './period-notices.service';

type TClient = Prisma.TransactionClient;

const MAX_ATTEMPTS = 3;

/** FIN-02 2.3 row 11 gives the whole locking 30 seconds. */
const LOCK_TIMEOUT_MS = 30_000;

const monthOfPeriod = (period: Pick<TPeriodRow, 'startDate'>): string =>
  monthOf(toDayOf(period.startDate));

/** QT-22 e: FIN-13's changes as the notice lists them, entry numbers only. */
const listChanges = (
  entries: readonly IChangedEntry[],
): Omit<TPeriodLedgerChange, 'previousLockedAt'> => {
  const numbersOf = (change: IChangedEntry['change']): string[] =>
    entries.flatMap((entry) =>
      entry.change === change && entry.entryNumber !== null ? [entry.entryNumber] : [],
    );
  return {
    added: numbersOf('ADDED'),
    amended: numbersOf('AMENDED'),
    cancelled: numbersOf('CANCELLED'),
  };
};

/**
 * "Khóa kỳ" (FIN-02 UC 4.4 luồng khóa), on the protocol of FIN-13's `PeriodLockService`: the
 * balances are compared first, outside any transaction (QT-55); then one READ COMMITTED transaction
 * whose first statement moves the period from OPEN to LOCKED. Every write of an entry holds that
 * row FOR SHARE, so from there on the period holds still and every condition read after it is true
 * at commit; a condition not met throws, which opens the period again. A second lock (E03) waits on
 * the row and finds it locked; a reopening of the period before, confirmed meanwhile (E05), either
 * commits first and fails (a), or waits and finds its request expired.
 */
@Injectable()
export class PeriodLockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerLocks: LedgerPeriodLockService,
    private readonly sequences: DocumentSequenceLockService,
    private readonly facts: PeriodFactsService,
    private readonly approvals: ApprovalsService,
    private readonly notices: PeriodNoticesService,
    private readonly list: PeriodListService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Bước 3, 4, 3d, 3h, 3i, 4a, 4b: what the dialog opens with. The reconciliation runs as it opens
   * ("Khóa kỳ" pressed); nothing else is written.
   */
  async preview(user: IAuthUser, id: string, context: IAuditContext): Promise<IPeriodLockPreview> {
    const companyId = periodCompanyOf(user);
    const period = await this.facts.findOwn(this.prisma, companyId, id);
    const month = monthOfPeriod(period);
    if (period.status === ELockStatus.Locked) {
      throw periodLockRefusal.alreadyLocked(month);
    }
    const { runId } = await this.ledgerLocks.reconcile({
      companyId,
      periodId: id,
      actorId: user.id,
      audit: context,
    });
    const company = await this.facts.findCompany(this.prisma, companyId);
    const [conditionFacts, cash, previous, held] = await Promise.all([
      this.facts.findConditionFacts(this.prisma, company, period, runId),
      this.facts.findUnclassifiedCash(this.prisma, companyId, period.id),
      this.facts.findNeighbour(this.prisma, companyId, period, 'previous'),
      this.permissions.findHeld(user.id, companyId),
    ]);
    const conditions = composeLockConditions(conditionFacts);
    const [waiting] = previous ? await this.findWaitingReopen(this.prisma, previous.id) : [];
    return {
      periodId: period.id,
      period: month,
      companyName: company.name,
      conditions,
      areConditionsMet: areConditionsMet(conditions),
      unclassifiedCash: cash.count > 0 ? cash : null,
      canOpenUnclassifiedCash: hasPermission(held, EAuditModule.Fin13, EPermissionAction.View),
      expiringReopen:
        previous && waiting ? { requestId: waiting.id, period: monthOfPeriod(previous) } : null,
    };
  }

  /** Bước 5, 6, 5a, QT-93 e, QT-74 d. */
  async lock(
    user: IAuthUser,
    id: string,
    input: IPeriodLockInput,
    context: IAuditContext,
  ): Promise<IAccountingPeriodListRow> {
    const companyId = periodCompanyOf(user);
    // A period locked already (QT-93 e), or from the start, is told before a reconciliation runs
    // for nothing; the conditional update below stays the guard against a lock at the same time.
    const found = await this.facts.findOwn(this.prisma, companyId, id);
    if (found.status === ELockStatus.Locked) {
      throw periodLockRefusal.alreadyLocked(monthOfPeriod(found));
    }
    const { runId } = await this.ledgerLocks.reconcile({
      companyId,
      periodId: id,
      actorId: user.id,
      audit: context,
    });
    const noticeIds = await this.locking(() =>
      this.prisma.$transaction((tx) => this.lockIn(tx, { user, id, input, context, runId }), {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        timeout: LOCK_TIMEOUT_MS,
      }),
    );
    this.notifications.dispatchAll(noticeIds);
    return this.list.findOne(user, id);
  }

  /** A transaction the database broke for a deadlock (E05) is made again; nothing was written. */
  private async locking<T>(work: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await work();
      } catch (error) {
        if (!isSerializationFailure(error) || attempt === MAX_ATTEMPTS) {
          throw error;
        }
        await pauseBeforeRetry(attempt);
      }
    }
  }

  private async lockIn(
    tx: TClient,
    ask: {
      user: IAuthUser;
      id: string;
      input: IPeriodLockInput;
      context: IAuditContext;
      runId: string;
    },
  ): Promise<string[]> {
    const { user, id, input, context, runId } = ask;
    const companyId = periodCompanyOf(user);
    const at = new Date();
    // First statement: the period is held from here on (FIN-13's protocol).
    const { count } = await tx.accountingPeriod.updateMany({
      where: { id, companyId, status: ELockStatus.Open },
      data: { status: ELockStatus.Locked, lockedById: user.id, lockedAt: at },
    });
    const period = await this.facts.findOwn(tx, companyId, id);
    const month = monthOfPeriod(period);
    if (count === 0) {
      throw periodLockRefusal.alreadyLocked(month);
    }
    const company = await this.facts.findCompany(tx, companyId);
    const conditions = composeLockConditions(
      await this.facts.findConditionFacts(tx, company, period, runId),
    );
    if (!areConditionsMet(conditions)) {
      throw periodLockRefusal.conditionsUnmet(conditions);
    }
    const previous = await this.facts.findNeighbour(tx, companyId, period, 'previous');
    const waiting = previous ? await this.findWaitingReopen(tx, previous.id) : [];
    if (previous && waiting.length > 0 && input.isExpiryConfirmed !== true) {
      throw periodLockRefusal.expiresReopen(monthOfPeriod(previous), month);
    }
    const ledgerHash = await this.ledgerLocks.computeChecksum(tx, companyId, id);
    await tx.accountingPeriod.update({ where: { id }, data: { ledgerHash } });
    const cash = await this.facts.findUnclassifiedCash(tx, companyId, id);
    const lastLock = await tx.periodLockEvent.findFirst({
      where: { periodId: id, action: EPeriodLockAction.Lock },
      orderBy: { occurredAt: 'desc' },
      select: { ledgerHash: true, occurredAt: true },
    });
    const reason = input.reason?.trim() || null;
    await tx.periodLockEvent.create({
      data: {
        periodId: id,
        action: EPeriodLockAction.Lock,
        actorId: user.id,
        occurredAt: at,
        ledgerHash,
        unclassifiedCashCount: cash.count,
        unclassifiedCashTotal: cash.total,
        reason,
      },
    });
    const closed = await this.sequences.close(tx, { companyId, periodId: id }, at);
    const auditEntries: IAuditEntry[] = [
      composePeriodEntry(
        EAuditAction.LockPeriod,
        period,
        { status: ELockStatus.Open },
        {
          status: ELockStatus.Locked,
          ledgerHash,
          reason,
          unclassifiedCashCount: cash.count,
          unclassifiedCashTotal: cash.total,
        },
      ),
      ...(await this.lockYearIfDone(tx, period)),
      // QT-74 g: the sequences closed, with their last numbers.
      ...closed.auditEntries,
    ];
    const base = { companyId, companyName: company.name, period: month };
    const change: TPeriodLedgerChange | null =
      lastLock && lastLock.ledgerHash !== ledgerHash
        ? {
            previousLockedAt: lastLock.occurredAt.toISOString(),
            ...listChanges(
              await this.ledgerLocks.findChangedEntries(tx, companyId, {
                periodId: id,
                from: lastLock.occurredAt,
                to: at,
              }),
            ),
          }
        : null;
    const noticeIds = await this.notices.recordLocked(tx, {
      ...base,
      actorId: user.id,
      at,
      ledgerHash,
      change,
    });
    const expired =
      previous && waiting.length > 0
        ? await this.approvals.expirePending(tx, {
            kind: EApprovalRequestKind.PeriodReopen,
            targetType: EApprovalTargetType.AccountingPeriod,
            targetKey: previous.id,
          })
        : null;
    if (previous && expired) {
      auditEntries.push(expired.auditEntry);
      noticeIds.push(
        ...(await this.notices.recordReopenExpired(tx, {
          ...base,
          period: monthOfPeriod(previous),
          nextPeriod: month,
          at,
          requesterId: expired.requesterId,
          deciderIds: expired.deciderIds,
        })),
      );
    }
    // Last: it holds the row that numbers the audit log until the transaction ends.
    await this.auditLog.record(tx, context, auditEntries);
    return noticeIds;
  }

  private findWaitingReopen(client: TClient, periodId: string) {
    return this.approvals.findPending(client, EApprovalTargetType.AccountingPeriod, [periodId]);
  }

  /** QT-23 b: the year locks with its last open period. */
  private async lockYearIfDone(tx: TClient, period: TPeriodRow): Promise<IAuditEntry[]> {
    const open = await tx.accountingPeriod.count({
      where: { fiscalYearId: period.fiscalYearId, status: ELockStatus.Open },
    });
    if (open > 0) {
      return [];
    }
    const { count } = await tx.fiscalYear.updateMany({
      where: { id: period.fiscalYearId, status: ELockStatus.Open },
      data: { status: ELockStatus.Locked },
    });
    return count === 0
      ? []
      : [
          composeYearStatusEntry(
            { id: period.fiscalYearId, companyId: period.companyId },
            ELockStatus.Open,
            ELockStatus.Locked,
          ),
        ];
  }
}
