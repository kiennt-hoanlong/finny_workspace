import { TPartnerCodeChangeStepRole } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { ENotificationKind, IPartnerCodeChangeNotice } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { PartnerLinksService } from './partner-links.service';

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

/** A step that came up, as its turn is kept: the step, and when it came up. */
export interface ICodeChangeTurnTold {
  role: TPartnerCodeChangeStepRole;
  companyId: string;
  toldAt: Date;
}

/**
 * The notices of a code change request, by email until Lark is connected (G1d of the FIN-03 plan).
 * Each is recorded in the transaction of the change it reports, one for each person who may
 * decide the step; `dispatch` sends them once that transaction is saved.
 */
@Injectable()
export class PartnerCodeChangeNoticesService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly links: PartnerLinksService,
  ) {}

  /**
   * QT-24.4 c: the request was sent, the step before it decided, it passed on, or it moved because
   * who holds its role changed. The turn is kept, numbered after the last one: the 08:00 run reads
   * it to tell a step that moved by itself once, and two writers of one turn hit the index on the
   * number. With no recipients, the turn is only kept.
   */
  async recordTurn(
    tx: Prisma.TransactionClient,
    change: ICodeChangeNoticeSubject,
    turn: ICodeChangeTurnTold,
    recipientIds: readonly string[],
  ): Promise<string[]> {
    const last = await tx.partnerCodeChangeTurn.findFirst({
      where: { changeId: change.id },
      select: { seq: true },
      orderBy: { seq: 'desc' },
    });
    await tx.partnerCodeChangeTurn.create({
      data: {
        changeId: change.id,
        seq: (last?.seq ?? 0) + 1,
        approverRole: turn.role,
        companyId: turn.companyId,
        toldAt: turn.toldAt,
      },
    });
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

  /**
   * UC 4.10 4a, QT-12 c, QT-13.6 a: to the submitter of each request, with the reason. A submitter
   * whose account is locked is told nothing (QT-24.1 e).
   */
  async recordRejected(
    tx: Prisma.TransactionClient,
    changes: readonly (ICodeChangeNoticeSubject & { submittedById: string })[],
    reason: string,
  ): Promise<string[]> {
    if (changes.length === 0) {
      return [];
    }
    const active = await tx.user.findMany({
      where: {
        id: { in: changes.map(({ submittedById }) => submittedById) },
        status: UserStatus.ACTIVE,
      },
      select: { id: true },
    });
    const told = new Set(active.map(({ id }) => id));
    return Promise.all(
      changes
        .filter(({ submittedById }) => told.has(submittedById))
        .map((change) =>
          this.notifications.record(tx, {
            kind: ENotificationKind.PartnerCodeChangeRejected,
            recipientUserId: change.submittedById,
            payload: { ...this.describe(change), reason },
          }),
        ),
    );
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
      link: this.links.codeChange(id),
    };
  }
}
