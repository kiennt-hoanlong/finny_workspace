import { partnerCodeChangePagePath } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { TEnv } from '../../config/env.schema';
import { ENotificationKind, IPartnerCodeChangeNotice } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';

/** What a notice reads of a request: what it names, and who sent it. */
export const CODE_CHANGE_NOTICE_SELECT = {
  id: true,
  oldCode: true,
  newCode: true,
  submittedById: true,
  approverCompanyId: true,
  approverCompany: { select: { name: true } },
} as const satisfies Prisma.PartnerCodeChangeSelect;

/** What of a request its notices name. */
export interface ICodeChangeNoticeSubject {
  id: string;
  oldCode: string;
  newCode: string;
  approverCompany: { name: string };
}

/**
 * The notices of a code change request, by email until Lark is connected (G1d of the FIN-03 plan).
 * Each is recorded in the transaction of the change it reports, one for each person who may
 * decide the step; `dispatch` sends them once that transaction is saved.
 */
@Injectable()
export class PartnerCodeChangeNoticesService {
  private readonly webAppUrl: string;

  constructor(
    private readonly notifications: NotificationsService,
    config: ConfigService<TEnv, true>,
  ) {
    this.webAppUrl = config.get('WEB_APP_URL', { infer: true });
  }

  /** QT-24.4 c: the request was sent, the step before it decided, or it passed on. */
  recordTurn(
    tx: Prisma.TransactionClient,
    change: ICodeChangeNoticeSubject,
    recipientIds: readonly string[],
  ): Promise<string[]> {
    const payload = this.describe(change);
    return Promise.all(
      recipientIds.map((recipientUserId) =>
        this.notifications.record(tx, {
          kind: ENotificationKind.PartnerCodeChangeTurn,
          recipientUserId,
          payload,
        }),
      ),
    );
  }

  /** QT-24.4 a, d: the step has waited `waitedDays` days. */
  recordReminder(
    tx: Prisma.TransactionClient,
    change: ICodeChangeNoticeSubject,
    recipientIds: readonly string[],
    waitedDays: number,
  ): Promise<string[]> {
    const payload = { ...this.describe(change), waitedDays };
    return Promise.all(
      recipientIds.map((recipientUserId) =>
        this.notifications.record(tx, {
          kind: ENotificationKind.PartnerCodeChangeReminder,
          recipientUserId,
          payload,
        }),
      ),
    );
  }

  /** UC 4.10 4a, QT-12 c, QT-13.6 a: to the submitter, with the reason. */
  recordRejected(
    tx: Prisma.TransactionClient,
    change: ICodeChangeNoticeSubject & { submittedById: string },
    reason: string,
  ): Promise<string> {
    return this.notifications.record(tx, {
      kind: ENotificationKind.PartnerCodeChangeRejected,
      recipientUserId: change.submittedById,
      payload: { ...this.describe(change), reason },
    });
  }

  dispatch(noticeIds: readonly string[]): void {
    noticeIds.forEach((noticeId) => {
      this.notifications.dispatch(noticeId);
    });
  }

  private describe({
    id,
    oldCode,
    newCode,
    approverCompany,
  }: ICodeChangeNoticeSubject): IPartnerCodeChangeNotice {
    return {
      oldCode,
      newCode,
      companyName: approverCompany.name,
      link: this.webAppUrl === '' ? null : `${this.webAppUrl}${partnerCodeChangePagePath(id)}`,
    };
  }
}
