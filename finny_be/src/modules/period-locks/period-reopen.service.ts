import {
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  ECompanyRole,
  EControlSettingKey,
  ELockStatus,
  EPeriodLockAction,
  EPeriodReopenOutcome,
  IPeriodReopenInput,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { PasswordConfirmationService } from '../auth/password-confirmation.service';
import { ControlSettingValuesService } from '../control-settings/control-setting-values.service';
import { DocumentSequenceLockService } from '../journal/document-sequence-lock.service';
import { LedgerCatalogService } from '../journal/ledger-catalog.service';
import { LedgerWriteService } from '../journal/ledger-write.service';
import { PeriodFactsService } from './period-facts.service';
import { PeriodListService, periodCompanyOf } from './period-list.service';
import { periodLockRefusal } from './period-lock.errors';
import {
  composeRelockDeadline,
  findReopenRefusal,
  IPeriodRefusal,
  monthOf,
  needsReopenApproval,
} from './period-lock.rules';
import {
  composePeriodEntry,
  composeYearStatusEntry,
  IAccountingPeriodListRow,
  TPeriodRow,
  toDayOf,
} from './period-lock.view';
import { PeriodNoticesService } from './period-notices.service';

type TClient = Prisma.TransactionClient;

/** What a reopening leaves for the transaction that runs it to finish. */
export interface IReopenWrite {
  auditEntries: IAuditEntry[];
  noticeIds: string[];
}

/** Who a reopening is put to, and the CEO who confirmed it when it waited for one (4a). */
export interface IReopenActor {
  /** The opener, or the requester of a confirmed request (history and notices name them). */
  actorId: string;
  reason: string;
  confirmedBy: { id: string; label: string } | null;
}

/** FIN-01 QT-03b: the same refusal as a route that asks the password up front. */
const passwordRequired = (): AppException =>
  new AppException(
    HttpStatus.FORBIDDEN,
    EApiErrorCode.PasswordConfirmationRequired,
    'Confirm with your password',
  );

const toMonthLabel = (month: string): string => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

/**
 * "Mở lại kỳ" (FIN-02 UC 4.4 luồng mở lại). Held like a lock: the books of the company, then the
 * period and the one after it FOR UPDATE, so two reopenings (E04) or a lock of the next period
 * (E05) cannot both pass. A year whose statements are issued needs the CEO unless a CEO asks
 * (QT-20.2 c): the request is sent instead and the period stays locked.
 */
@Injectable()
export class PeriodReopenService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly catalog: LedgerCatalogService,
    private readonly facts: PeriodFactsService,
    private readonly approvals: ApprovalsService,
    private readonly notices: PeriodNoticesService,
    private readonly list: PeriodListService,
    private readonly permissions: PermissionsService,
    private readonly settings: ControlSettingValuesService,
    private readonly sequences: DocumentSequenceLockService,
    private readonly passwords: PasswordConfirmationService,
    private readonly prisma: PrismaService,
  ) {}

  /** Bước 1 to 6, 1b, 1c, 2a, 2b, 3a, 4a. */
  async reopen(
    user: IAuthUser,
    id: string,
    input: IPeriodReopenInput,
    context: IAuditContext,
    confirmPassword?: string,
  ): Promise<{ outcome: EPeriodReopenOutcome; period: IAccountingPeriodListRow }> {
    const companyId = periodCompanyOf(user);
    const reason = input.reason.trim();
    // FIN-02 mục 2.3 dòng 13, FIN-01 QT-03b: reopening at once asks the password again; a request
    // to the CEO does not (the CEO is asked on confirming). Asked outside the transaction, which
    // may run again, once the rules of the flow chart and 3a pass.
    const isAtOnce = !(await this.decide(this.prisma, user, companyId, id)).needsApproval;
    if (isAtOnce) {
      if (reason.length === 0) {
        throw periodLockRefusal.reopenReasonRequired();
      }
      await this.passwords.confirm(user, confirmPassword, context);
    }
    const outcome = await this.ledger.run(companyId, { audit: context }, async (tx) => {
      const { period, needsApproval } = await this.decide(tx, user, companyId, id, true);
      if (needsApproval) {
        const noticeIds = await this.approvals.submit(
          tx,
          {
            kind: EApprovalRequestKind.PeriodReopen,
            companyId,
            targetType: EApprovalTargetType.AccountingPeriod,
            targetKey: period.id,
            targetLabel: toMonthLabel(monthOf(toDayOf(period.startDate))),
            changes: [{ field: 'status', before: ELockStatus.Locked, after: ELockStatus.Open }],
            data: { periodId: period.id, reason },
            reason,
            evidenceFileIds: input.evidenceFileIds ?? [],
            requesterId: user.id,
          },
          context,
        );
        return { result: EPeriodReopenOutcome.Requested, auditEntries: [], noticeIds };
      }
      // Asked for a request a moment ago, it would reopen at once now: without the password.
      if (!isAtOnce) {
        throw passwordRequired();
      }
      const written = await this.applyReopen(tx, period, {
        actorId: user.id,
        reason,
        confirmedBy: null,
      });
      return { result: EPeriodReopenOutcome.Reopened, ...written };
    });
    return { outcome, period: await this.list.findOne(user, id) };
  }

  /**
   * 1c, 1b, 2b, 2a, then QT-20.2 c: whether the reopening waits for the CEO. With `hold`, inside the
   * transaction of the reopening, on the period held FOR UPDATE.
   */
  private async decide(
    client: TClient,
    user: IAuthUser,
    companyId: string,
    id: string,
    hold = false,
  ): Promise<{ period: TPeriodRow; needsApproval: boolean }> {
    const period = hold
      ? await this.holdPeriod(client, companyId, id)
      : await this.facts.findOwn(client, companyId, id);
    const refusal = await this.findRefusal(client, period, true);
    if (refusal) {
      throw periodLockRefusal.rule(refusal);
    }
    const roles = await this.permissions.findRolesAt(client, user.id, companyId);
    const fsIssuedOn = period.fiscalYear.fsIssuedOn && toDayOf(period.fiscalYear.fsIssuedOn);
    return {
      period,
      needsApproval: needsReopenApproval({ fsIssuedOn, isCeo: roles.includes(ECompanyRole.Ceo) }),
    };
  }

  /**
   * Holds the period and the one after it FOR UPDATE, oldest first, and reads it again under the
   * lock. Run inside the transaction of the reopening.
   */
  async holdPeriod(tx: TClient, companyId: string, id: string): Promise<TPeriodRow> {
    const found = await this.facts.findOwn(tx, companyId, id);
    const next = await this.facts.findNeighbour(tx, companyId, found, 'next');
    await this.catalog.lockPeriodsForChange(tx, companyId, next ? [found.id, next.id] : [found.id]);
    return this.facts.findOwn(tx, companyId, id);
  }

  /**
   * 1c, 1b, 2b, 2a (QT-20.1, QT-20.3 a). A request being confirmed is the pending one itself, so
   * `checkPending` is off then.
   */
  async findRefusal(
    tx: TClient,
    period: TPeriodRow,
    checkPending: boolean,
  ): Promise<IPeriodRefusal | null> {
    const [company, lastLocked, pending] = await Promise.all([
      this.facts.findCompany(tx, period.companyId),
      this.facts.findLastLocked(tx, period.companyId),
      checkPending
        ? this.approvals.findPending(tx, EApprovalTargetType.AccountingPeriod, [period.id])
        : Promise.resolve([]),
    ]);
    return findReopenRefusal({
      period: monthOf(toDayOf(period.startDate)),
      status: period.status,
      isPreLocked: period.isPreLocked,
      hasPendingReopen: pending.length > 0,
      lastLocked,
      firstPeriod: company.firstPeriod,
    });
  }

  /**
   * Bước 4 to 6: the period opens, its lock and hash are cleared (the hash stays on the history,
   * QT-22 d), the year opens again (QT-23 c), and the notices are recorded.
   */
  async applyReopen(tx: TClient, period: TPeriodRow, actor: IReopenActor): Promise<IReopenWrite> {
    const month = monthOf(toDayOf(period.startDate));
    const { count } = await tx.accountingPeriod.updateMany({
      where: { id: period.id, status: ELockStatus.Locked },
      data: { status: ELockStatus.Open, lockedById: null, lockedAt: null, ledgerHash: null },
    });
    if (count === 0) {
      throw periodLockRefusal.notLocked(month);
    }
    const at = new Date();
    await tx.periodLockEvent.create({
      data: {
        periodId: period.id,
        action: EPeriodLockAction.Reopen,
        actorId: actor.actorId,
        occurredAt: at,
        ledgerHash: period.ledgerHash,
        reason: actor.reason,
      },
    });
    const opened = await tx.fiscalYear.updateMany({
      where: { id: period.fiscalYearId, status: ELockStatus.Locked },
      data: { status: ELockStatus.Open },
    });
    // QT-74 e: the sequences this period closed open again.
    const reopened = await this.sequences.reopen(tx, {
      companyId: period.companyId,
      periodId: period.id,
    });
    const company = await this.facts.findCompany(tx, period.companyId);
    const deadlineDay = await this.settings.findValue(
      tx,
      period.companyId,
      EControlSettingKey.PeriodLockDeadlineDay,
    );
    const noticeIds = await this.notices.recordReopened(tx, {
      companyId: period.companyId,
      companyName: company.name,
      period: month,
      openerId: actor.actorId,
      at,
      relockDeadline: composeRelockDeadline(calendarDateOf(at), deadlineDay),
      confirmedBy: actor.confirmedBy,
    });
    return {
      auditEntries: [
        composePeriodEntry(
          EAuditAction.Reopen,
          period,
          { status: ELockStatus.Locked, ledgerHash: period.ledgerHash },
          { status: ELockStatus.Open, reason: actor.reason },
        ),
        ...(opened.count > 0
          ? [
              composeYearStatusEntry(
                { id: period.fiscalYearId, companyId: period.companyId },
                ELockStatus.Locked,
                ELockStatus.Open,
              ),
            ]
          : []),
        // QT-74 g: with their last numbers.
        ...reopened.auditEntries,
      ],
      noticeIds,
    };
  }
}
