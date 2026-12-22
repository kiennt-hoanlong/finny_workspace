import {
  accountingPeriodPagePath,
  composePermissionCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { TEnv } from '../../config/env.schema';
import { PermissionsService } from '../access-control/permissions.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind, TPeriodLedgerChange } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';

type TClient = Prisma.TransactionClient;

/** The period a notice is about. */
export interface INoticePeriod {
  companyId: string;
  companyName: string;
  /** `YYYY-MM`. */
  period: string;
}

/**
 * The notices of FIN-02 UC 4.4 (Bảng 3.1 dòng 1 to 4, 18, 19, 23, 27). Each is recorded in the
 * transaction of the change it reports and answered as ids to send once that is saved.
 */
@Injectable()
export class PeriodNoticesService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
    private readonly permissions: PermissionsService,
    config: ConfigService<TEnv, true>,
  ) {
    this.webAppUrl = config.get('WEB_APP_URL', { infer: true });
  }

  private readonly webAppUrl: string;

  /** FIN-01 mục 6 dòng 23: "{họ tên} (vai trò)", the role that gives the cell used. */
  composeActor(
    tx: TClient,
    userId: string,
    companyId: string,
    action: EPermissionAction,
  ): Promise<string> {
    return this.permissions.composeActorLabel(
      tx,
      userId,
      companyId,
      composePermissionCode(EAuditModule.Fin02, action),
    );
  }

  /** Dòng 1, or dòng 2 with `change`: to the CEO, the other company's when the CEO locked. */
  async recordLocked(
    tx: TClient,
    facts: INoticePeriod & {
      actorId: string;
      at: Date;
      ledgerHash: string;
      change: TPeriodLedgerChange | null;
    },
  ): Promise<string[]> {
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findForCatalogueChange(tx, facts.companyId, facts.actorId),
      {
        kind: ENotificationKind.PeriodLockedControl,
        payload: {
          actor: await this.composeActor(
            tx,
            facts.actorId,
            facts.companyId,
            EPermissionAction.LockPeriod,
          ),
          at: facts.at.toISOString(),
          period: facts.period,
          companyName: facts.companyName,
          ledgerHash: facts.ledgerHash,
          change: facts.change,
        },
      },
    );
  }

  /** Dòng 18 to the requester, dòng 23 to whoever would have decided. */
  async recordReopenExpired(
    tx: TClient,
    facts: INoticePeriod & {
      nextPeriod: string;
      at: Date;
      requesterId: string;
      deciderIds: string[];
    },
  ): Promise<string[]> {
    const payload = {
      at: facts.at.toISOString(),
      period: facts.period,
      nextPeriod: facts.nextPeriod,
      companyName: facts.companyName,
    };
    const toRequester = await this.notifications.record(tx, {
      kind: ENotificationKind.PeriodReopenExpired,
      recipientUserId: facts.requesterId,
      payload,
    });
    const toDeciders = await this.notifications.recordForAll(tx, facts.deciderIds, {
      kind: ENotificationKind.PeriodReopenExpiredDecider,
      payload,
    });
    return [toRequester, ...toDeciders];
  }

  /**
   * A reopening. At once (bước 5, 6): dòng 3, and dòng 19 to the named chief accountant. Confirmed
   * by a CEO (4a): dòng 27 to the CEO of the other company, never the one who confirmed, and dòng
   * 19; no dòng 3. `openerId` is the requester then.
   */
  async recordReopened(
    tx: TClient,
    facts: INoticePeriod & {
      openerId: string;
      at: Date;
      relockDeadline: string;
      confirmedBy: { id: string; label: string } | null;
    },
  ): Promise<string[]> {
    const { control, relock } = await this.recipients.findForPeriodReopen(
      tx,
      facts.companyId,
      facts.openerId,
    );
    const opener = await this.composeActor(
      tx,
      facts.openerId,
      facts.companyId,
      EPermissionAction.Reopen,
    );
    const base = {
      at: facts.at.toISOString(),
      period: facts.period,
      companyName: facts.companyName,
    };
    const reported = facts.confirmedBy
      ? await this.notifications.recordForAll(
          tx,
          await this.recipients.findOtherCompanyDirectors(tx, facts.companyId, [
            facts.confirmedBy.id,
          ]),
          {
            kind: ENotificationKind.PeriodReopenConfirmedControl,
            payload: { ...base, actor: facts.confirmedBy.label },
          },
        )
      : await this.notifications.recordForAll(tx, control, {
          kind: ENotificationKind.PeriodReopenedControl,
          payload: { ...base, actor: opener },
        });
    const reminded = await this.notifications.recordForAll(tx, relock, {
      kind: ENotificationKind.PeriodRelockReminder,
      payload: {
        actor: opener,
        period: facts.period,
        companyName: facts.companyName,
        deadline: facts.relockDeadline,
      },
    });
    return [...reported, ...reminded];
  }

  /** Dòng 4, column "Chưa có FIN-21" of issue #37: every click that finds the books changed. */
  async recordLedgerMismatch(
    tx: TClient,
    facts: INoticePeriod & { fiscalYearId: string; periodId: string; actorId: string; at: Date },
  ): Promise<string[]> {
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findForCatalogueChange(tx, facts.companyId, facts.actorId),
      {
        kind: ENotificationKind.PeriodLedgerMismatchControl,
        payload: {
          actor: await this.composeActor(
            tx,
            facts.actorId,
            facts.companyId,
            EPermissionAction.View,
          ),
          at: facts.at.toISOString(),
          period: facts.period,
          companyName: facts.companyName,
          // Absolute with the address of the application; without it, the path in it still says
          // where to look.
          link: `${this.webAppUrl}${accountingPeriodPagePath(facts.fiscalYearId, facts.periodId)}`,
        },
      },
    );
  }

  dispatch(noticeIds: string[]): void {
    this.notifications.dispatchAll(noticeIds);
  }
}
