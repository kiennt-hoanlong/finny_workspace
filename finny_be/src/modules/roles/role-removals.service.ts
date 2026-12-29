import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyRole,
  ECompanyStatus,
  EDepartmentStatus,
  IRemoveRoleInput,
  isImmediateNoticeRole,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SessionEndReason } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { RecordVersionsService, TWriteVerdict } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CustodianNoticesService } from '../custodians/custodian-notices.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { UserScopeService } from '../users/user-scope.service';
import { roleNotAssigned, roleRefusal } from './role-admin.errors';
import { IRoleChangeRequest, RoleCompanyAccessService } from './role-company-access.service';
import { composeNoticeRoleNames, findRoleNames } from './role-names';
import {
  composeAssignmentKey,
  composeAssignmentRecord,
  isSameReading,
  matchRoleTaken,
} from './role-reading';

/** The roles a company may not lose its last active holder of (QT-11 a, b). */
const GUARDED_ROLES: readonly ECompanyRole[] = [ECompanyRole.CompanyAdmin, ECompanyRole.Ceo];

interface IRemoval {
  user: IAuthUser;
  actor: string;
  subjectId: string;
  companyId: string;
  role: ECompanyRole;
  input: IRemoveRoleInput;
  request: IRoleChangeRequest;
}

/**
 * Removing a role at a company (FIN-01 UC 4.9, removal flow, G1a to G3a). One's own roles may be
 * removed too (QT-45.3 a). The last-holder and chief-accountant checks run in the serializable
 * transaction that deletes (QT-11, QT-11a, QT-38).
 */
@Injectable()
export class RoleRemovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: RoleCompanyAccessService,
    private readonly scope: UserScopeService,
    private readonly sessions: SessionsService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
    private readonly custodians: CustodianNoticesService,
    private readonly versions: RecordVersionsService,
  ) {}

  async remove(
    user: IAuthUser,
    subjectId: string,
    companyId: string,
    role: ECompanyRole,
    input: IRemoveRoleInput,
    request: IRoleChangeRequest,
  ): Promise<void> {
    await this.access.assertMayChange(user, subjectId, companyId, request);
    const removal = {
      user,
      actor: await this.scope.findActorName(user),
      subjectId,
      companyId,
      role,
      input,
      request,
    };
    // An old page is refused before a password is asked for; read again in the transaction below.
    if ((await this.prisma.$transaction((tx) => this.checkIn(tx, removal))) === 'repeat') {
      return;
    }
    await this.access.confirmPasswordFor(user, [role], request);
    try {
      const noticeIds = await this.prisma.serializable((tx) => this.removeIn(tx, removal));
      this.notifications.dispatchAll(noticeIds);
    } catch (error) {
      if (error instanceof AppException && error.code === EApiErrorCode.LastHolder) {
        await this.auditLog.recordRejection(request.audit, {
          path: request.path,
          attempted: `remove ${role}`,
          reason: EAuditRejectionReason.LastHolder,
          module: EAuditModule.Fin01,
          objectType: EAuditObjectType.UserCompanyRole,
          objectId: composeAssignmentKey(subjectId, companyId),
          companyId,
        });
      }
      throw error;
    }
  }

  /** As `RoleAssignmentsService.checkReading`: here the save is done once the role is not held. */
  private async checkReading(
    tx: Prisma.TransactionClient,
    { subjectId, companyId, role, input, request }: IRemoval,
    companyName: string,
  ): Promise<TWriteVerdict> {
    const [subject, held] = await Promise.all([
      tx.user.findUnique({ where: { id: subjectId }, select: { name: true } }),
      tx.userCompanyRole.findMany({
        where: { userId: subjectId, companyId },
        select: { role: true, assignedAt: true },
      }),
    ]);
    const isHeld = held.some((row) => row.role === role);
    if (isHeld && isSameReading(held, input.expectedRoles)) {
      return 'write';
    }
    const record = composeAssignmentRecord(
      { id: subjectId, name: subject?.name ?? '' },
      { id: companyId, name: companyName },
      held,
    );
    return isHeld
      ? this.versions.settleStale(tx, record, request.audit, false)
      : this.versions.settleDone(tx, record, request.audit, {
          match: matchRoleTaken(role),
          alreadyDone: roleNotAssigned,
        });
  }

  /** The active company the role goes from; `repeat` when the caller has taken it away already. */
  private async checkIn(tx: Prisma.TransactionClient, removal: IRemoval) {
    const company = await tx.company.findUnique({
      where: { id: removal.companyId },
      select: { code: true, name: true, shortName: true, status: true, chiefAccountantId: true },
    });
    if (!company) {
      throw new NotFoundException('Company not found');
    }
    if (company.status !== ECompanyStatus.Active) {
      throw roleRefusal(EApiErrorCode.CompanyInactive, 'The company is inactive');
    }
    const verdict = await this.checkReading(tx, removal, displayCompanyName(company));
    return verdict === 'repeat' ? verdict : company;
  }

  /** Uses only `tx`: it runs inside a serializable transaction. Answers the notices to send. */
  private async removeIn(tx: Prisma.TransactionClient, removal: IRemoval): Promise<string[]> {
    const { user, subjectId, companyId, role } = removal;
    const company = await this.checkIn(tx, removal);
    if (company === 'repeat') {
      return [];
    }
    const assignment = { userId_companyId_role: { userId: subjectId, companyId, role } };
    await this.assertRemovable(tx, removal, company.chiefAccountantId);
    const before = await tx.userCompanyRole.findMany({
      where: { userId: subjectId, companyId },
      select: { role: true },
    });
    await tx.userCompanyRole.delete({ where: assignment });
    await this.sessions.endAllOf(
      subjectId,
      { reason: SessionEndReason.ROLE_CHANGED, endedById: user.id },
      tx,
    );
    const noticeIds = isImmediateNoticeRole(role)
      ? await this.recordNotice(tx, removal, displayCompanyName(company))
      : [];
    // 4.9 G3b, QT-37.3 b, d: a custodian the removal leaves ineligible.
    const definition = await tx.companyRoleDefinition.findUniqueOrThrow({
      where: { code: role },
      select: { displayName: true },
    });
    noticeIds.push(
      ...(await this.custodians.recordRoleRemoved(
        tx,
        subjectId,
        companyId,
        definition.displayName,
      )),
    );
    await this.auditLog.record(tx, removal.request.audit, {
      action: EAuditAction.Delete,
      objectType: EAuditObjectType.UserCompanyRole,
      module: EAuditModule.Fin01,
      objectId: composeAssignmentKey(subjectId, companyId),
      companyId,
      before: {
        userId: subjectId,
        companyId,
        roles: before.map((row) => row.role),
        // The history of the user tells it from here: a deletion keeps no `after`.
        removedRoles: [role],
      },
      after: {
        userId: subjectId,
        companyId,
        roles: before.map((row) => row.role).filter((kept) => kept !== role),
      },
    });
    return noticeIds;
  }

  /** G1b, G2c (QT-11), G2a (QT-38) and the question of G2d. */
  private async assertRemovable(
    tx: Prisma.TransactionClient,
    { subjectId, companyId, role, input }: IRemoval,
    chiefAccountantId: string | null,
  ): Promise<void> {
    if (GUARDED_ROLES.includes(role)) {
      const isActive =
        (await tx.user.count({ where: { id: subjectId, ...ACTIVE_USER_WHERE } })) > 0;
      const others = await tx.userCompanyRole.count({
        where: { companyId, role, userId: { not: subjectId }, user: ACTIVE_USER_WHERE },
      });
      if (isActive && others === 0) {
        throw roleRefusal(
          EApiErrorCode.LastHolder,
          'The user is the last active holder of this role at the company',
        );
      }
    }
    if (role === ECompanyRole.ChiefAccountant && chiefAccountantId === subjectId) {
      throw roleRefusal(
        EApiErrorCode.RoleHolderIsChiefAccountant,
        'The user stands as chief accountant of the company',
      );
    }
    if (role === ECompanyRole.Manager && input.isDepartmentHeadConfirmed !== true) {
      const headed = await tx.department.findMany({
        where: { companyId, headUserId: subjectId, status: EDepartmentStatus.Active },
        orderBy: { code: 'asc' },
        select: { name: true },
      });
      if (headed.length > 0) {
        throw roleRefusal(
          EApiErrorCode.DepartmentHeadConfirmationRequired,
          'The manager heads departments here',
          headed.map(({ name }) => name),
        );
      }
    }
  }

  private async recordNotice(
    tx: Prisma.TransactionClient,
    { actor, subjectId, companyId, role }: IRemoval,
    companyName: string,
  ): Promise<string[]> {
    const subject = await tx.user.findUniqueOrThrow({
      where: { id: subjectId },
      select: { name: true },
    });
    return this.notifications.recordForAll(
      tx,
      await this.controlRecipients.findForRoleAssignment(tx, subjectId, companyId, role),
      {
        kind: ENotificationKind.RoleRemovedControl,
        payload: {
          actor,
          accountName: subject.name,
          roleName: composeNoticeRoleNames(await findRoleNames(tx), [role]),
          companyName,
          at: new Date().toISOString(),
        },
      },
    );
  }
}
