import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  IUpdateRoleInput,
  ROLE_ORIGINAL_NAMES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { UserScopeService } from '../users/user-scope.service';
import { roleRefusal } from './role-admin.errors';
import { checkRoleName } from './role-name.rules';

/**
 * Renaming a role or changing its description (FIN-01 UC 4.11, role edit flow). The nine roles are
 * fixed: none is added, deleted or turned off (QT-24). A new name is told to every director with
 * the original one (Bảng 3.3a).
 */
@Injectable()
export class RoleDefinitionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: UserScopeService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
  ) {}

  async update(
    user: IAuthUser,
    role: ECompanyRole,
    input: IUpdateRoleInput,
    audit: IAuditContext,
  ): Promise<void> {
    const actor = await this.scope.findActorName(user);
    try {
      const noticeIds = await this.prisma.$transaction(async (tx) => {
        const roles = await tx.companyRoleDefinition.findMany({
          select: { code: true, displayName: true, description: true },
        });
        const before = roles.find(({ code }) => code === role);
        if (!before) {
          throw new Error(`Role ${role} is not seeded`);
        }
        const refusal = checkRoleName(
          input.name,
          roles
            .filter(({ code }) => code !== role)
            .map(({ code, displayName }) => ({
              role: code,
              name: displayName,
            })),
        );
        if (refusal) {
          throw roleRefusal(refusal.code, 'The role name cannot be used', refusal.mentions);
        }
        await tx.companyRoleDefinition.update({
          where: { code: role },
          data: { displayName: input.name, description: input.description, updatedById: user.id },
        });
        await this.auditLog.record(tx, audit, {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.Role,
          module: EAuditModule.Fin01,
          objectId: role,
          companyId: null,
          before: { displayName: before.displayName, description: before.description },
          after: { displayName: input.name, description: input.description },
        });
        if (before.displayName === input.name) {
          return [];
        }
        return this.notifications.recordForAll(
          tx,
          await this.controlRecipients.findEveryDirector(tx),
          {
            kind: ENotificationKind.RoleRenamedControl,
            payload: {
              actor,
              originalName: ROLE_ORIGINAL_NAMES[role],
              oldName: before.displayName,
              newName: input.name,
              at: new Date().toISOString(),
            },
          },
        );
      });
      this.notifications.dispatchAll(noticeIds);
    } catch (error) {
      if (isUniqueViolation(error)) {
        // Another rename took the name in between: the unique index ignoring case decided.
        throw roleRefusal(EApiErrorCode.RoleNameTaken, 'The role name is already used');
      }
      throw error;
    }
  }
}
