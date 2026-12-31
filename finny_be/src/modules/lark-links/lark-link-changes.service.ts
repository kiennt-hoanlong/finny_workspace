import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  ELarkLinkEndReason,
  ELarkLinkSource,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, SessionEndReason } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ILarkIdentity, ILarkLinkView } from '../lark-accounts/lark-link.view';
import { LarkLinksService } from '../lark-accounts/lark-links.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import {
  ELarkLinkChange,
  ENotificationKind,
  TLarkLinkChange,
} from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';

/** Who did it, and from which session: that session is not ended by the change. */
export interface ILinkActor {
  userId: string;
  /** As the control notice names them. */
  name: string;
  sessionId: string | null;
  audit: IAuditContext;
}

export interface ILinkSubject {
  id: string;
  name: string;
}

/** The link the confirmation made, with the notices to send once it is saved. */
export interface ILinkSaved {
  link: ILarkLinkView;
  noticeIds: string[];
}

/** `null`: the user has no link any more: someone removed or changed it meanwhile. */
export type TLinkRemoved = { link: ILarkLinkView; noticeIds: string[] } | null;

/** "Mã sự kiện của tin do FIN-04 phát sinh": the user and the moment, to the second. */
const eventKeyOf = (userId: string, now: Date): string =>
  `SK-LK-${userId}-${now.toISOString().replace(/\D/g, '').slice(0, 14)}`;

const ENDED_BY: Readonly<Record<TLarkLinkChange, ELarkLinkEndReason>> = {
  [ELarkLinkChange.Changed]: ELarkLinkEndReason.Changed,
  [ELarkLinkChange.UnlinkedBySelf]: ELarkLinkEndReason.UnlinkedBySelf,
  [ELarkLinkChange.UnlinkedByAdmin]: ELarkLinkEndReason.UnlinkedByAdmin,
};

/**
 * What changes when a user's Lark link is made, replaced or removed (FIN-04 "Liên kết tài khoản
 * Lark của người dùng"), each time in one transaction the caller opens: the link, the notices,
 * the sessions opened through the old account, and the lines of the access log. The two unique
 * indexes of `lark_links` decide between two requests that meet.
 */
@Injectable()
export class LarkLinkChangesService {
  constructor(
    private readonly links: LarkLinksService,
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
    private readonly sessions: SessionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * UC-03 step 6: the user confirmed `identity` as their own Lark account. Answers `null` when
   * another user, who is not locked, linked it themselves meanwhile (E3).
   */
  async confirm(
    tx: Prisma.TransactionClient,
    actor: ILinkActor,
    identity: ILarkIdentity,
    now: Date,
  ): Promise<ILinkSaved | null> {
    const own = await this.links.findCurrentOf(actor.userId, tx);
    const holder = await this.links.findHolderOf(identity.openId, tx);
    const isOwn = holder?.link.userId === actor.userId;
    if (holder && !isOwn && holder.link.source === ELarkLinkSource.Self && !holder.isHolderLocked) {
      return null;
    }
    const subject = { id: actor.userId, name: actor.name };
    const noticeIds: string[] = [];
    let link: ILarkLinkView | null;
    if (own && isOwn) {
      // The account an email match found, or one that may not sign in since a lock: made the
      // user's own. Nothing was replaced, so nobody else is told.
      link = await this.links.confirm(tx, own.id, identity, actor.userId, now);
    } else {
      if (holder) {
        // An email match of someone else, or the link of a locked user: it gives way.
        await this.links.end(tx, holder.link.id, ELarkLinkEndReason.TakenOver, now);
      }
      if (own) {
        noticeIds.push(
          ...(await this.endLink(tx, actor, subject, own, ELarkLinkChange.Changed, now, identity)),
        );
      }
      link = await this.links.create(
        tx,
        actor.userId,
        identity,
        ELarkLinkSource.Self,
        actor.userId,
        now,
      );
    }
    if (!link) {
      return null;
    }
    // Dòng 11: to the account just linked, wherever the user's notices went before.
    noticeIds.push(
      await this.notifications.record(tx, {
        kind: ENotificationKind.LarkLinkConfirmed,
        recipientUserId: actor.userId,
        payload: { accountName: actor.name },
        event: { key: `${eventKeyOf(actor.userId, now)}-NEW`, larkAccount: link.unionId },
      }),
    );
    await this.auditLog.record(tx, actor.audit, {
      action: own && isOwn ? EAuditAction.Update : EAuditAction.Create,
      module: EAuditModule.Fin04,
      objectType: EAuditObjectType.LarkLink,
      objectId: link.id,
      companyId: null,
      relatedCompanyIds: await this.findCompanyIds(tx, actor.userId),
      before: own ? { openId: own.openId, source: own.source } : null,
      after: { openId: link.openId, source: link.source, displayName: link.displayName },
    });
    return { link, noticeIds };
  }

  /** UC-03 A5, and FIN-01 "Luồng gỡ liên kết Lark": the user, or an administrator, removes it. */
  async remove(
    tx: Prisma.TransactionClient,
    actor: ILinkActor,
    subject: ILinkSubject,
    now: Date,
  ): Promise<TLinkRemoved> {
    const link = await this.links.findCurrentOf(subject.id, tx);
    if (!link) {
      return null;
    }
    const change =
      actor.userId === subject.id
        ? ELarkLinkChange.UnlinkedBySelf
        : ELarkLinkChange.UnlinkedByAdmin;
    const noticeIds = await this.endLink(tx, actor, subject, link, change, now, null);
    await this.auditLog.record(tx, actor.audit, {
      action: EAuditAction.Delete,
      module: EAuditModule.Fin04,
      objectType: EAuditObjectType.LarkLink,
      objectId: link.id,
      companyId: null,
      relatedCompanyIds: await this.findCompanyIds(tx, subject.id),
      before: { openId: link.openId, source: link.source, displayName: link.displayName },
      after: null,
    });
    return { link, noticeIds };
  }

  /**
   * "Khi đổi hoặc gỡ liên kết": the old account is told, the directors are told, and the
   * sessions opened through the old account end, but for the one making the change.
   */
  private async endLink(
    tx: Prisma.TransactionClient,
    actor: ILinkActor,
    subject: ILinkSubject,
    old: ILarkLinkView,
    change: TLarkLinkChange,
    now: Date,
    replacement: ILarkIdentity | null,
  ): Promise<string[]> {
    if (!(await this.links.end(tx, old.id, ENDED_BY[change], now))) {
      return [];
    }
    const key = eventKeyOf(subject.id, now);
    const at = now.toISOString();
    const directorIds = await tx.userCompanyRole.findMany({
      where: { userId: subject.id, role: ECompanyRole.Ceo },
      select: { userId: true },
      take: 1,
    });
    // Dòng 7: straight to the old account. Not written for a user who is no longer active.
    const toOldAccount = await this.notifications.record(tx, {
      kind: ENotificationKind.LarkLinkEnded,
      recipientUserId: subject.id,
      payload: { accountName: subject.name, at, isDirector: directorIds.length > 0 },
      event: { key: `${key}-OLD`, larkAccount: old.unionId },
    });
    // Dòng 6: to the directors, never to the user.
    const toDirectors = await this.notifications.recordForAll(
      tx,
      await this.recipients.findForLarkLinkChange(tx, subject.id),
      {
        kind: ENotificationKind.LarkLinkChangedControl,
        payload: {
          actor: actor.name,
          at,
          change,
          accountName: subject.name,
          oldLarkName: old.displayName,
          newLarkName: replacement?.displayName ?? null,
        },
        event: { key, sentByRole: ECompanyRole.Ceo },
      },
    );
    await this.sessions.endOpenedThroughLark(tx, subject.id, old.openId, actor.sessionId, {
      reason: SessionEndReason.LARK_LINK_CHANGED,
      endedById: actor.userId,
    });
    return [toOldAccount, ...toDirectors];
  }

  private async findCompanyIds(tx: Prisma.TransactionClient, userId: string): Promise<string[]> {
    const held = await tx.userCompanyRole.findMany({
      where: { userId },
      distinct: ['companyId'],
      select: { companyId: true },
    });
    return held.map(({ companyId }) => companyId);
  }
}
