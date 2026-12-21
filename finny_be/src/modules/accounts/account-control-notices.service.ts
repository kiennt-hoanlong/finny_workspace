import {
  composePermissionCode,
  EAuditModule,
  EManualControlLevel,
  EPermissionAction,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PermissionsService } from '../access-control/permissions.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { quoteRegulationNo } from '../notifications/policy-notice-templates';
import { splitRaisedCodes } from './account.rules';

const FIN02_VIEW = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);

export interface IControlLevelFacts {
  /** The account's company; `null` for a shared account. */
  companyId: string | null;
  actorId: string;
  /** Who made the change, as the notice names them. */
  actorName: string;
  /** The role that gave them "Đổi chính sách" (issue #6). */
  actorRole: string;
  changedAt: Date;
  accountCode: string;
  before: EManualControlLevel;
  after: EManualControlLevel;
  /** The children raised with it (issue #5); each recipient is told of them as they see them. */
  raised: { code: string; companyId: string | null }[];
}

/**
 * FIN-02 QT-84, Bảng 3.1 row 9: a changed manual control level is reported to the CEO of the
 * account's company, or of every company for a shared account, never to the CEO who changed it.
 * Each is told of the children raised as they see them (issue #14). Recorded in the transaction
 * of the change; `dispatch` sends once it is saved.
 */
@Injectable()
export class AccountControlNoticesService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
    private readonly permissions: PermissionsService,
  ) {}

  async recordLevelChanged(
    tx: Prisma.TransactionClient,
    {
      companyId,
      actorId,
      actorName,
      actorRole,
      changedAt,
      accountCode,
      before,
      after,
      raised,
    }: IControlLevelFacts,
  ): Promise<string[]> {
    const recipientIds = await this.recipients.findForCatalogueChange(tx, companyId, actorId);
    const seen = await this.permissions.findCompaniesWithCell(tx, recipientIds, FIN02_VIEW);
    const noticeIds: string[] = [];
    // One after the other: a transaction has a single connection.
    for (const recipientId of recipientIds) {
      const told = splitRaisedCodes(raised, seen.get(recipientId) ?? new Set());
      noticeIds.push(
        await this.notifications.record(tx, {
          recipientUserId: recipientId,
          kind: ENotificationKind.AccountControlLevelChanged,
          payload: {
            actor: actorName,
            actorRole,
            at: changedAt.toISOString(),
            accountCode,
            isShared: companyId === null,
            before,
            after,
            raisedCodes: told.codes,
            otherCompanyCount: told.otherCompanyCount,
          },
        }),
      );
    }
    return noticeIds;
  }

  /**
   * FIN-02 Bảng 3.1 dòng 10: a lifted posting lock, to the same CEOs as row 9. The regulation is
   * named only when its number is a plain code (QT-84 d, issue #30).
   */
  async recordUnlocked(
    tx: Prisma.TransactionClient,
    facts: {
      companyId: string | null;
      actorId: string;
      actor: string;
      accountCode: string;
      regulationNo: string;
      regulationCompanyName: string;
    },
  ): Promise<string[]> {
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findForCatalogueChange(tx, facts.companyId, facts.actorId),
      {
        kind: ENotificationKind.AccountPostingUnlockedControl,
        payload: {
          actor: facts.actor,
          at: new Date().toISOString(),
          accountCode: facts.accountCode,
          isShared: facts.companyId === null,
          regulationNo: quoteRegulationNo(facts.regulationNo),
          regulationCompanyName: facts.regulationCompanyName,
        },
      },
    );
  }

  dispatch(noticeIds: string[]): void {
    this.notifications.dispatchAll(noticeIds);
  }
}
