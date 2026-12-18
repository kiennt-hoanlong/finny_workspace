import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';

export interface IIssueDateFilledFacts {
  companyId: string;
  companyName: string;
  actorId: string;
  /** Who filled the date, as the notice names them. */
  actorName: string;
  filledAt: Date;
  year: number;
}

/**
 * FIN-02 QT-84, QT-87 a, Bảng 3.1 row 26: the first issue date of a year's statements is reported
 * to the CEO of the company, or to the CEO of the other company when that CEO filled it (QT-84 j).
 * Recorded in the transaction of the change; `dispatch` sends once it is saved.
 */
@Injectable()
export class FiscalYearNoticesService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
  ) {}

  async recordIssueDateFilled(
    tx: Prisma.TransactionClient,
    { companyId, companyName, actorId, actorName, filledAt, year }: IIssueDateFilledFacts,
  ): Promise<string[]> {
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findForCatalogueChange(tx, companyId, actorId),
      {
        kind: ENotificationKind.FsIssuedOnFilledControl,
        payload: { actor: actorName, at: filledAt.toISOString(), year, companyName },
      },
    );
  }

  dispatch(noticeIds: string[]): void {
    this.notifications.dispatchAll(noticeIds);
  }
}
