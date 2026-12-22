import {
  EAuditAction,
  ELockStatus,
  EPeriodLedgerCheckOutcome,
  IPeriodLedgerCheckResult,
  IPeriodLockEventView,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LedgerCatalogService } from '../journal/ledger-catalog.service';
import { PeriodLockService as LedgerPeriodLockService } from '../journal/period-lock.service';
import { PeriodFactsService } from './period-facts.service';
import { periodCompanyOf } from './period-list.service';
import { periodLockRefusal } from './period-lock.errors';
import { markLedgerChanges, monthOf } from './period-lock.rules';
import { composePeriodEntry, toDayOf } from './period-lock.view';
import { PeriodNoticesService } from './period-notices.service';

/** `IPeriodLockEventView` before it is written as JSON, where the moment becomes a string. */
export interface IPeriodLockEventRow extends Omit<IPeriodLockEventView, 'occurredAt'> {
  occurredAt: Date;
}

/**
 * "Lịch sử" and "Kiểm tra sổ" (FIN-02 UC 4.4, luồng xem lịch sử và kiểm tra sổ). The history is
 * read only: no route changes or deletes a line (QT-21 b). The check computes the hash with
 * FIN-13's `recomputeChecksum`, the algorithm the lock stored it with.
 */
@Injectable()
export class PeriodHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly facts: PeriodFactsService,
    private readonly ledgerLocks: LedgerPeriodLockService,
    private readonly catalog: LedgerCatalogService,
    private readonly notices: PeriodNoticesService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Bước 1, 2: newest first. */
  async findHistory(user: IAuthUser, id: string): Promise<IPeriodLockEventRow[]> {
    const period = await this.facts.findOwn(this.prisma, periodCompanyOf(user), id);
    const events = await this.prisma.periodLockEvent.findMany({
      where: { periodId: period.id },
      orderBy: { occurredAt: 'desc' },
      select: {
        id: true,
        action: true,
        actor: { select: { name: true } },
        occurredAt: true,
        reason: true,
        ledgerHash: true,
        unclassifiedCashCount: true,
        unclassifiedCashTotal: true,
      },
    });
    return markLedgerChanges(
      events.map(({ actor, unclassifiedCashTotal, ...event }) => ({
        ...event,
        actorName: actor.name,
        unclassifiedCashTotal: unclassifiedCashTotal.toNumber(),
      })),
    );
  }

  /**
   * Bước 3, 4, 4a (issue #37, column "Chưa có FIN-21", the user's choice): the hash is computed
   * again from the entries the period has now, each entry's checksum from its rows (QT-22 h), with
   * FIN-13's algorithm, and compared with the one stored at the lock. No incident is
   * opened; every click that finds the books changed is logged and told to the CEO (Bảng 3.1
   * dòng 4).
   */
  async check(
    user: IAuthUser,
    id: string,
    context: IAuditContext,
  ): Promise<Omit<IPeriodLedgerCheckResult, 'checkedAt'> & { checkedAt: Date }> {
    const companyId = periodCompanyOf(user);
    const period = await this.facts.findOwn(this.prisma, companyId, id);
    const month = monthOf(toDayOf(period.startDate));
    if (period.isPreLocked) {
      const company = await this.facts.findCompany(this.prisma, companyId);
      throw periodLockRefusal.preLocked(month, company.firstPeriod ?? '');
    }
    if (period.status !== ELockStatus.Locked || period.ledgerHash === null) {
      throw periodLockRefusal.notLocked(month);
    }
    const checkedAt = new Date();
    const hash = await this.ledgerLocks.recomputeChecksum(this.prisma, companyId, id);
    const base = { periodId: id, period: month, checkedAt };
    if (hash === period.ledgerHash) {
      return { ...base, isMatched: true, outcome: EPeriodLedgerCheckOutcome.Matched };
    }
    const company = await this.facts.findCompany(this.prisma, companyId);
    const noticeIds = await this.prisma.$transaction(async (tx) => {
      // The period is held as it is until this is saved, and must still be the lock that was
      // checked: reopened, or locked again meanwhile, its books are not "changed outside Finny".
      await this.catalog.lockPeriods(tx, companyId, [id]);
      const current = await this.facts.findOwn(tx, companyId, id);
      if (current.status !== ELockStatus.Locked || current.ledgerHash !== period.ledgerHash) {
        throw periodLockRefusal.notLocked(month);
      }
      const ids = await this.notices.recordLedgerMismatch(tx, {
        companyId,
        companyName: company.name,
        period: month,
        fiscalYearId: period.fiscalYearId,
        periodId: id,
        actorId: user.id,
        at: checkedAt,
      });
      await this.auditLog.record(
        tx,
        context,
        composePeriodEntry(
          EAuditAction.LedgerMismatch,
          period,
          { ledgerHash: period.ledgerHash },
          { ledgerHash: hash },
        ),
      );
      return ids;
    });
    this.notices.dispatch(noticeIds);
    return { ...base, isMatched: false, outcome: EPeriodLedgerCheckOutcome.Changed };
  }
}
