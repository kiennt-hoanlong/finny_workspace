import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyRole,
  ECompanyStatus,
  EEmployeeStatus,
  IAssignRolesInput,
  isImmediateNoticeRole,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SessionEndReason } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { composeUserEntry } from '../users/user-audit';
import { UserScopeService } from '../users/user-scope.service';
import { UsersService } from '../users/users.service';
import { roleRefusal } from './role-admin.errors';
import { checkAssignment, listWorkingRecordRoles } from './role-assignment.rules';
import { IRoleChangeRequest, RoleCompanyAccessService } from './role-company-access.service';
import { composeNoticeRoleNames, findRoleNames } from './role-names';

const COMPANY_SELECT = {
  id: true,
  code: true,
  name: true,
  shortName: true,
  status: true,
  allowDualRoles: true,
} as const satisfies Prisma.CompanySelect;

/** A refusal of the rules that is also an attempt worth a line in the log (QT-34 h). */
const LOGGED_REFUSALS: ReadonlyMap<string, EAuditRejectionReason> = new Map([
  [EApiErrorCode.RolePairForbidden, EAuditRejectionReason.ForbiddenRolePair],
  [EApiErrorCode.AdministratorExtraRoleForbidden, EAuditRejectionReason.ForbiddenRolePair],
  [EApiErrorCode.AdministratorExtraRoleNeedsDualRoles, EAuditRejectionReason.DualRolesNotAllowed],
]);

interface IAssignment {
  user: IAuthUser;
  actor: string;
  subjectId: string;
  companyId: string;
  roles: ECompanyRole[];
  input: IAssignRolesInput;
  request: IRoleChangeRequest;
}

/** The key of an assignment in the log: a save covers one person at one company. */
export const composeAssignmentKey = (userId: string, companyId: string): string =>
  `${userId}:${companyId}`;

/**
 * Assigning roles at a company (FIN-01 UC 4.9, sequence diagram 7). One save is one change: one
 * audit line, one notice listing every role, and one role failing refuses them all (QT-46.1 d).
 * Every rule is read again in the serializable transaction that writes (QT-11a).
 */
@Injectable()
export class RoleAssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: RoleCompanyAccessService,
    private readonly scope: UserScopeService,
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
  ) {}

  async assign(
    user: IAuthUser,
    subjectId: string,
    companyId: string,
    input: IAssignRolesInput,
    request: IRoleChangeRequest,
  ): Promise<void> {
    const roles = [...new Set(input.roles)];
    await this.access.assertMayChange(user, subjectId, companyId, request);
    const change = {
      user,
      actor: await this.scope.findActorName(user),
      subjectId,
      companyId,
      roles,
      input,
      request,
    };
    try {
      // The rules first: the password is asked only when every role passes (diagram 7). They
      // are read again in the transaction that writes.
      await this.prisma.$transaction((tx) => this.checkIn(tx, change));
      await this.access.confirmPasswordFor(user, roles, request);
      const noticeIds = await this.prisma.serializable((tx) => this.assignIn(tx, change));
      this.notifications.dispatchAll(noticeIds);
    } catch (error) {
      const reason = error instanceof AppException ? LOGGED_REFUSALS.get(error.code) : undefined;
      if (reason) {
        await this.auditLog.recordRejection(request.audit, {
          path: request.path,
          attempted: `assign ${roles.join(', ')}`,
          reason,
          module: EAuditModule.Fin01,
          objectType: EAuditObjectType.UserCompanyRole,
          objectId: composeAssignmentKey(subjectId, companyId),
          companyId,
        });
      }
      if (isUniqueViolation(error)) {
        // Another save gave the same role first (3a).
        throw roleRefusal(EApiErrorCode.RoleAlreadyAssigned, 'The role is already assigned');
      }
      throw error;
    }
  }

  /**
   * Every rule of the save (3a to 3j), the state of the company and of the account included.
   * Uses only `tx`. Answers what the write needs.
   */
  private async checkIn(tx: Prisma.TransactionClient, change: IAssignment) {
    const { user, subjectId, companyId, roles, input } = change;
    const company = await tx.company.findUnique({
      where: { id: companyId },
      select: COMPANY_SELECT,
    });
    if (!company) {
      throw new NotFoundException('Company not found');
    }
    if (company.status !== ECompanyStatus.Active) {
      throw roleRefusal(EApiErrorCode.CompanyInactive, 'The company is inactive');
    }
    const subject = await tx.user.findFirst({
      where: { id: subjectId, ...ACTIVE_USER_WHERE },
      select: { name: true },
    });
    if (!subject) {
      throw roleRefusal(EApiErrorCode.UserLocked, 'Only an active account is given a role');
    }
    const held = await tx.userCompanyRole.findMany({
      where: { userId: subjectId },
      select: { companyId: true, role: true },
    });
    const dualRoleCompanies = await tx.company.findMany({
      where: { allowDualRoles: true },
      select: { id: true },
    });
    const names = await findRoleNames(tx);
    const outcome = checkAssignment({
      actorId: user.id,
      subjectId,
      companyId,
      isDualRoleAllowed: company.allowDualRoles,
      dualRoleCompanyIds: dualRoleCompanies.map(({ id }) => id),
      held,
      requested: roles,
      isDualRoleConfirmed: input.isDualRoleConfirmed === true,
    });
    if (!outcome.isAllowed) {
      throw roleRefusal(
        outcome.code,
        'The roles break a rule of FIN-01 UC 4.9',
        outcome.mentions.map((role) => names.get(role) ?? role),
      );
    }
    const resigned = await tx.employee.findFirst({
      where: { userId: subjectId, companyId, resignationDate: { not: null } },
      select: { resignationDate: true },
    });
    if (resigned?.resignationDate) {
      throw roleRefusal(
        EApiErrorCode.RoleHolderResigned,
        'The employee record has a resignation date',
        [resigned.resignationDate.toISOString().slice(0, 10), displayCompanyName(company)],
      );
    }
    const needingRecord = listWorkingRecordRoles(roles);
    if (needingRecord.length > 0 && !(await this.hasWorkingRecord(tx, subjectId))) {
      throw roleRefusal(
        EApiErrorCode.RoleNeedsEmployeeRecord,
        'The account is linked to no working employee record',
        needingRecord.map((role) => names.get(role) ?? role),
      );
    }
    return { company, subject, held, names };
  }

  /** At any company of the group, not only the one of the save (QT-45.1 e). */
  private async hasWorkingRecord(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
    return (await tx.employee.count({ where: { userId, status: EEmployeeStatus.Active } })) > 0;
  }

  /** Uses only `tx`: it runs inside a serializable transaction. Answers the notices to send. */
  private async assignIn(tx: Prisma.TransactionClient, change: IAssignment): Promise<string[]> {
    const { user, actor, subjectId, companyId, roles } = change;
    const { company, subject, held, names } = await this.checkIn(tx, change);
    const before = held.filter((role) => role.companyId === companyId).map(({ role }) => role);
    await tx.userCompanyRole.createMany({
      data: roles.map((role) => ({ userId: subjectId, companyId, role, assignedById: user.id })),
    });
    if (held.length === 0) {
      await this.fillDefaultCompany(tx, change);
    }
    await this.sessions.endAllOf(
      subjectId,
      { reason: SessionEndReason.ROLE_CHANGED, endedById: user.id },
      tx,
    );
    const watched = roles.filter(isImmediateNoticeRole);
    const noticeIds =
      watched.length === 0
        ? []
        : await this.notifications.recordForAll(
            tx,
            await this.findRecipients(tx, subjectId, companyId, watched),
            {
              kind: ENotificationKind.RoleAssignedControl,
              payload: {
                actor,
                accountName: subject.name,
                roleName: composeNoticeRoleNames(names, watched),
                companyName: displayCompanyName(company),
                at: new Date().toISOString(),
              },
            },
          );
    await this.auditLog.record(tx, change.request.audit, {
      action: EAuditAction.Create,
      objectType: EAuditObjectType.UserCompanyRole,
      module: EAuditModule.Fin01,
      objectId: composeAssignmentKey(subjectId, companyId),
      companyId,
      before: { userId: subjectId, companyId, roles: before },
      after: {
        userId: subjectId,
        companyId,
        roles: [...before, ...roles],
        // The history of the user tells them from here: a creation keeps no `before`.
        assignedRoles: roles,
      },
    });
    return noticeIds;
  }

  /**
   * QT-08 c: the first role of someone who holds none anywhere makes its company their default one.
   * A default left from before is out of use without a role, so it is replaced. Someone who holds
   * a role keeps an empty default: that is a choice of theirs (UC 4.2 step 2).
   */
  private async fillDefaultCompany(
    tx: Prisma.TransactionClient,
    { subjectId, companyId, request }: IAssignment,
  ): Promise<void> {
    const previous = await this.users.setDefaultCompany(tx, subjectId, companyId);
    if (previous === companyId) {
      return;
    }
    await this.auditLog.record(
      tx,
      request.audit,
      composeUserEntry(EAuditAction.Update, subjectId, {
        relatedCompanyIds: [companyId],
        before: { defaultCompanyId: previous },
        after: { defaultCompanyId: companyId },
      }),
    );
  }

  /** The directors told about the save: each watched role adds its own (Bảng 3.3a). */
  private async findRecipients(
    tx: Prisma.TransactionClient,
    subjectId: string,
    companyId: string,
    roles: ECompanyRole[],
  ): Promise<string[]> {
    const recipients = new Set<string>();
    for (const role of roles) {
      (await this.controlRecipients.findForRoleAssignment(tx, subjectId, companyId, role)).forEach(
        (id) => recipients.add(id),
      );
    }
    return [...recipients];
  }
}
