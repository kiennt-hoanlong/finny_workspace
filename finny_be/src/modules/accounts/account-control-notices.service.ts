import { EManualControlLevel } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';

export interface IControlLevelFacts {
  /** The account's company; `null` for a shared account. */
  companyId: string | null;
  actorId: string;
  /** Who made the change, as the notice names them. */
  actorName: string;
  changedAt: Date;
  accountCode: string;
  before: EManualControlLevel;
  after: EManualControlLevel;
}

/**
 * FIN-02 QT-84, Bảng 3.1 row 9: a changed manual control level is reported to the CEO of the
 * account's company, or of every company for a shared account, never to the CEO who changed it.
 * Recorded in the transaction of the change; `dispatch` sends once it is saved.
 */
@Injectable()
export class AccountControlNoticesService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
  ) {}

  async recordLevelChanged(
    tx: Prisma.TransactionClient,
    { companyId, actorId, actorName, changedAt, accountCode, before, after }: IControlLevelFacts,
  ): Promise<string[]> {
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findForCatalogueChange(tx, companyId, actorId),
      {
        kind: ENotificationKind.AccountControlLevelChanged,
        payload: {
          actor: actorName,
          at: changedAt.toISOString(),
          accountCode,
          isShared: companyId === null,
          before,
          after,
        },
      },
    );
  }

  dispatch(noticeIds: string[]): void {
    this.notifications.dispatchAll(noticeIds);
  }
}
