import { EPermissionAction } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { LedgerCheckNoticesService } from './ledger-check-notices.service';

/** A reversal that was just posted. */
export interface IPostedReversal {
  companyId: string;
  originalNumber: string;
  reversalNumber: string;
  postingDate: Date;
  authorId: string;
  posterId: string;
  at: Date;
}

/**
 * FIN-13 Bảng 3.1 row 3 (QT-71 a): the CEO of the company learns at once that a person reversed a
 * posted entry. Recorded with the posting; it names no amount and not the reason, which is read in
 * Finny. Every reversal of Release 0 is made by a person (route 3.4), so every one is told.
 */
@Injectable()
export class JournalReversalNoticeService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
    private readonly names: LedgerCheckNoticesService,
  ) {}

  async record(tx: Prisma.TransactionClient, reversal: IPostedReversal): Promise<string[]> {
    const { companyId, authorId, posterId } = reversal;
    const poster = await this.names.findActorTitle(tx, posterId, companyId, EPermissionAction.Post);
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findForCompanyChange(tx, companyId, [posterId]),
      {
        kind: ENotificationKind.JournalReversedControl,
        payload: {
          actor: poster,
          at: reversal.at.toISOString(),
          companyName: await this.names.findCompanyName(tx, companyId),
          originalNumber: reversal.originalNumber,
          reversalNumber: reversal.reversalNumber,
          month: fromDateColumn(reversal.postingDate).slice(0, 7),
          author: await this.names.findActorTitle(
            tx,
            authorId,
            companyId,
            EPermissionAction.Create,
          ),
          poster,
        },
      },
    );
  }
}
