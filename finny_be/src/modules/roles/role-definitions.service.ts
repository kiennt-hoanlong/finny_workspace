import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  IRecordHistoryEntry,
  IRoleReading,
  IUpdateRoleInput,
  ROLE_ORIGINAL_NAMES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { StaleRecordService } from '../access-control/stale-record.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { composePageViewer, RecordHistoryService } from '../audit-log/record-history.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { UserScopeService } from '../users/user-scope.service';
import { roleRefusal } from './role-admin.errors';
import { checkRoleName, IRoleNameRefusal } from './role-name.rules';

interface IStoredRole {
  code: ECompanyRole;
  displayName: string;
  description: string | null;
  updatedAt: Date;
}

const isSame = (stored: IStoredRole, { name, description }: IRoleReading): boolean =>
  stored.displayName === name && stored.description === description;

/**
 * Renaming a role or changing its description (FIN-01 UC 4.11, role edit flow). The nine roles are
 * fixed: none is added, deleted or turned off (QT-24). A new name is told to every director with
 * the original one (Bảng 3.3a). Also the change history of a role, its cells included (step 7).
 */
@Injectable()
export class RoleDefinitionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: UserScopeService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
    private readonly history: RecordHistoryService,
    private readonly staleRecords: StaleRecordService,
  ) {}

  findHistory(
    user: IAuthUser,
    role: ECompanyRole,
    query: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    return this.history.findPage(
      { objectType: EAuditObjectType.Role, id: role },
      query,
      composePageViewer(user, EAuditModule.Fin01),
    );
  }

  async update(
    user: IAuthUser,
    role: ECompanyRole,
    input: IUpdateRoleInput,
    audit: IAuditContext,
  ): Promise<void> {
    const actor = await this.scope.findActorName(user);
    try {
      // Whether anything changed, and from which name, is read before the write: serializable, so
      // that one save sent twice at once is written and told once (mục 6 dòng 12).
      const noticeIds = await this.prisma.serializable(async (tx) => {
        const roles = await this.findRoles(tx);
        const before = roles.find(({ code }) => code === role);
        if (!before) {
          throw new Error(`Role ${role} is not seeded`);
        }
        // Saving what is already there writes nothing: no line, no notice (mục 6 dòng 7). Checked
        // first, so that the same save sent again is not told that its own first copy got there.
        if (isSame(before, input)) {
          return [];
        }
        if (input.expected && !isSame(before, input.expected)) {
          throw await this.composeStaleRefusal(tx, before, audit);
        }
        const refusal = this.checkName(before, input.name, roles);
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
        // Another rename took the name in between: the unique index ignoring case decided. Read
        // again, outside the transaction it ended, to say which role has the name now (S1b).
        const roles = await this.findRoles(this.prisma);
        const refusal = this.checkName({ code: role, displayName: null }, input.name, roles);
        throw roleRefusal(
          EApiErrorCode.RoleNameTaken,
          'The role name is already used',
          refusal?.mentions,
        );
      }
      throw error;
    }
  }

  private findRoles(client: Prisma.TransactionClient): Promise<IStoredRole[]> {
    return client.companyRoleDefinition.findMany({
      select: { code: true, displayName: true, description: true, updatedAt: true },
    });
  }

  /**
   * MSG-CHUNG-02 and 03: who saved the role since the form read it, and when. Whoever did was an
   * administrator: no other role reaches this form (QT-32).
   */
  private async composeStaleRefusal(
    tx: Prisma.TransactionClient,
    { code, displayName, updatedAt }: IStoredRole,
    audit: IAuditContext,
  ): Promise<AppException> {
    const { isOwn, mentions } = await this.staleRecords.describeChange(
      tx,
      { objectType: EAuditObjectType.Role, objectId: code },
      updatedAt,
      audit,
    );
    if (isOwn) {
      return roleRefusal(
        EApiErrorCode.RoleDetailsChangedByYou,
        'You changed this role in another tab. Reload the page.',
        [displayName, ...mentions],
      );
    }
    const [name = '', , at = ''] = mentions;
    const administrator = await tx.companyRoleDefinition.findUniqueOrThrow({
      where: { code: ECompanyRole.CompanyAdmin },
      select: { displayName: true },
    });
    return roleRefusal(
      EApiErrorCode.RoleDetailsChanged,
      'Someone else changed this role. Reload the page.',
      [displayName, name, administrator.displayName, at],
    );
  }

  private checkName(
    { code: role, displayName }: { code: ECompanyRole; displayName: string | null },
    name: string,
    roles: readonly IStoredRole[],
  ): IRoleNameRefusal | null {
    return checkRoleName({
      role,
      current: displayName,
      name,
      others: roles
        .filter(({ code }) => code !== role)
        .map(({ code, displayName: taken }) => ({ role: code, name: taken })),
    });
  }
}
