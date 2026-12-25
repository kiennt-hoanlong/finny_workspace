import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyStatus,
  EPermissionAction,
  ESessionState,
  IReviewSession,
  ISessionReviewFilters,
  ISessionReviewQuery,
  ISessionsEnded,
  hasPermission,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, SessionEndReason } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { readDevice } from '../profile/profile.rules';
import { RoleCompanyAccessService } from '../roles/role-company-access.service';
import { SessionsService } from '../sessions/sessions.service';
import { UserScopeService } from '../users/user-scope.service';

const sessionNotFound = (): AppException =>
  new AppException(HttpStatus.NOT_FOUND, EApiErrorCode.SessionNotFound, 'No such open session');

/**
 * The "Phiên đăng nhập" tab and the end of other people's sessions (FIN-01 UC 4.12, K1a to K1d).
 * The viewer sees the sessions of the people holding a role at a company where they hold the
 * View cell of FIN-01; ending one needs the Update cell at an active working company (QT-33,
 * QT-16.2). Ending a director's session is told to the other directors (Bảng 3.3a).
 */
@Injectable()
export class SessionReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: RoleCompanyAccessService,
    private readonly permissions: PermissionsService,
    private readonly scope: UserScopeService,
    private readonly sessions: SessionsService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
  ) {}

  async findPage(
    user: IAuthUser,
    query: Required<Pick<ISessionReviewQuery, 'page' | 'limit'>> & ISessionReviewQuery,
  ): Promise<PaginatedResult<IReviewSession>> {
    const [userIds, endable, canEnd] = await Promise.all([
      this.findReviewedUserIds(user),
      this.findReviewedUserIds(user, 'change'),
      this.canEnd(user),
    ]);
    // The filter only narrows the scope. Someone out of it gives an empty list, as nobody does: a
    // refusal would tell that the account exists.
    const { userId } = query;
    const askedIds = userId === undefined ? userIds : userIds.filter((id) => id === userId);
    const { sessions, total } = await this.sessions.findPageOf(askedIds, query.state, {
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    const items = sessions.map((session) => ({
      id: session.id,
      userId: session.userId,
      userName: session.userName,
      ...readDevice(session.userAgent),
      ip: session.ip,
      workingCompanyName: session.workingCompanyName,
      startedAt: session.startedAt.toISOString(),
      lastActivityAt: session.lastActivityAt.toISOString(),
      endsBy: session.endsBy.toISOString(),
      state: session.state,
      isCurrent: session.id === user.sessionId,
      // The same people `endOne` accepts: those at a company where the caller holds Update.
      canEnd: canEnd && session.state === ESessionState.Open && endable.includes(session.userId),
    }));
    return new PaginatedResult(items, total, query);
  }

  /** The people the list can be filtered by: the very ones whose sessions it shows. */
  async findFilters(user: IAuthUser): Promise<ISessionReviewFilters> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: await this.findReviewedUserIds(user) } },
      select: { id: true, name: true, email: true },
    });
    // Sorted here: the collation of the database may put Đ and accented letters after Z.
    users.sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.email.localeCompare(b.email));
    return { users };
  }

  /** "Kết thúc" on one open session (H28). The caller's own one ends like a logout (K1c). */
  async endOne(user: IAuthUser, id: string, audit: IAuditContext): Promise<void> {
    await this.assertMayEnd(user);
    const userIds = await this.findReviewedUserIds(user, 'change');
    const ownerId = await this.sessions.findOwnerId(id);
    if (ownerId === null || !userIds.includes(ownerId)) {
      throw sessionNotFound();
    }
    const noticeIds = await this.prisma.$transaction(async (tx) => {
      const isEnded = await this.sessions.endOneOfAny(userIds, id, this.endedBy(user), tx);
      if (!isEnded) {
        throw sessionNotFound();
      }
      await this.auditLog.record(tx, audit, {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.Session,
        module: EAuditModule.Fin01,
        objectId: id,
        companyId: null,
        before: { userId: ownerId, endedAt: null },
        after: { userId: ownerId, endReason: SessionEndReason.ENDED_BY_ADMIN },
      });
      return this.recordDirectorNotice(tx, user, ownerId);
    });
    this.notifications.dispatchAll(noticeIds);
  }

  /** "Kết thúc tất cả phiên" on a user page (K1d): answers how many it ended. */
  async endAllOf(user: IAuthUser, userId: string, audit: IAuditContext): Promise<ISessionsEnded> {
    await this.assertMayEnd(user);
    await this.scope.assertChangeable(user, userId);
    const { endedCount, noticeIds } = await this.prisma.$transaction(async (tx) => {
      // What the statement ended, not a count read before it: a session may end in between.
      const count = await this.sessions.endAllOf(userId, this.endedBy(user), tx);
      await this.auditLog.record(tx, audit, {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.Session,
        module: EAuditModule.Fin01,
        objectId: null,
        companyId: null,
        before: { userId, openSessions: count },
        after: { userId, openSessions: 0, endReason: SessionEndReason.ENDED_BY_ADMIN },
      });
      return {
        endedCount: count,
        noticeIds: count > 0 ? await this.recordDirectorNotice(tx, user, userId) : [],
      };
    });
    this.notifications.dispatchAll(noticeIds);
    return { endedCount };
  }

  /**
   * The people holding a role at a company where the caller holds the View cell of FIN-01, or,
   * to end a session, the Update cell (K1b): View alone at a company ends nobody's session there.
   */
  async findReviewedUserIds(user: IAuthUser, need: 'view' | 'change' = 'view'): Promise<string[]> {
    const viewed = await this.access.findViewedCompanies(user.id);
    const companyIds: string[] = [];
    // One after the other: each company asks for the caller's cells there.
    for (const { id } of viewed) {
      if (need === 'view' || (await this.access.canChange(user.id, id))) {
        companyIds.push(id);
      }
    }
    const holders = await this.prisma.userCompanyRole.findMany({
      where: { companyId: { in: companyIds } },
      distinct: ['userId'],
      select: { userId: true },
    });
    return holders.map(({ userId }) => userId);
  }

  private endedBy(user: IAuthUser) {
    return { reason: SessionEndReason.ENDED_BY_ADMIN, endedById: user.id };
  }

  /** The Update cell of FIN-01 at the working company, which must be active (K1b, QT-16.2). */
  private async canEnd(user: IAuthUser): Promise<boolean> {
    if (user.activeCompanyId === null) {
      return false;
    }
    const [held, company] = await Promise.all([
      this.permissions.findHeld(user.id, user.activeCompanyId),
      this.prisma.company.findUnique({
        where: { id: user.activeCompanyId },
        select: { status: true },
      }),
    ]);
    return (
      company?.status === ECompanyStatus.Active &&
      hasPermission(held, EAuditModule.Fin01, EPermissionAction.Update)
    );
  }

  private async assertMayEnd(user: IAuthUser): Promise<void> {
    if (!(await this.canEnd(user))) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        EApiErrorCode.PermissionDenied,
        'You do not have permission to do this',
      );
    }
  }

  /** A director's session ended: the directors of the other companies are told (Bảng 3.3a). */
  private async recordDirectorNotice(
    tx: Prisma.TransactionClient,
    user: IAuthUser,
    ownerId: string,
  ): Promise<string[]> {
    const recipients = await this.controlRecipients.findForDirectorChange(tx, ownerId);
    if (recipients.length === 0) {
      return [];
    }
    const [actor, owner] = await Promise.all([
      tx.user.findUniqueOrThrow({ where: { id: user.id }, select: { name: true } }),
      tx.user.findUniqueOrThrow({ where: { id: ownerId }, select: { name: true } }),
    ]);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.SessionEndedControl,
      payload: { actor: actor.name, accountName: owner.name, at: new Date().toISOString() },
    });
  }
}
