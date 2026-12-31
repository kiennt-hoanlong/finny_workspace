import {
  composePermissionCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EAuditRejectionReason,
  EApiErrorCode,
  findHardLock,
  IRoleMatrix,
  IRoleMatrixPage,
  IRoleMatrixPreview,
  IRoleMatrixSaved,
  ISaveRoleMatrixInput,
  PERMISSION_CATALOGUE,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { RecordVersionsService, TWriteVerdict } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { UserScopeService } from '../users/user-scope.service';
import { roleRefusal } from './role-admin.errors';
import { planMatrixSave, TMatrixSavePlan } from './role-matrix.rules';
import { composeNoticeRoleNames, findRoleNames } from './role-names';

/** The keys the cells of a role are logged under. */
const composeCellKeys = (role: ECompanyRole): string[] =>
  (Object.keys(PERMISSION_CATALOGUE) as EAuditModule[]).flatMap((module) =>
    PERMISSION_CATALOGUE[module].map(
      (action) => `${role}:${composePermissionCode(module, action)}`,
    ),
  );

/**
 * "Vai trò và quyền" (FIN-01 UC 4.11, sequence diagram 8): the nine roles and the matrix of each.
 * The matrix is shared by every company; only an administrator at the root company saves it
 * (QT-32, checked by the guard). A save holds the version it was read at: when another save went
 * first, it is refused rather than overwriting it.
 */
@Injectable()
export class RoleMatrixService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: UserScopeService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly versions: RecordVersionsService,
  ) {}

  /**
   * Step 1: the roles, each with its active holders at the working company. `canEdit` is what the
   * guard lets through: an administrator at the root company (QT-32), working at an active company
   * (QT-16.2).
   */
  async findPage(user: IAuthUser): Promise<IRoleMatrixPage> {
    const [roles, isRootAdministrator, working] = await Promise.all([
      this.prisma.companyRoleDefinition.findMany({
        orderBy: { sortOrder: 'asc' },
        select: {
          code: true,
          displayName: true,
          description: true,
          _count: {
            select: {
              holders: {
                where: { companyId: user.activeCompanyId ?? '', user: ACTIVE_USER_WHERE },
              },
            },
          },
        },
      }),
      this.permissions.isRootAdministrator(user.id),
      this.workingCompany.findById(user.activeCompanyId),
    ]);
    return {
      roles: roles.map(({ code, displayName, description, _count }) => ({
        role: code,
        name: displayName,
        description,
        holderCount: _count.holders,
      })),
      canEdit: isRootAdministrator && working?.isActive === true,
    };
  }

  /** Step 2 and 3: every cell of Bảng 4.11d, on or off, with its hard lock. */
  async findMatrix(user: IAuthUser, role: ECompanyRole): Promise<IRoleMatrix> {
    const [{ version, permissions }, isHeldByCaller] = await Promise.all([
      this.prisma.companyRoleDefinition.findUniqueOrThrow({
        where: { code: role },
        select: { version: true, permissions: { select: { permissionCode: true } } },
      }),
      this.isHeldBy(this.prisma, user, role),
    ]);
    const on = new Set(permissions.map(({ permissionCode }) => permissionCode));
    const cells = (Object.keys(PERMISSION_CATALOGUE) as EAuditModule[]).flatMap((module) =>
      PERMISSION_CATALOGUE[module].map((action) => ({
        module,
        action,
        isOn: on.has(composePermissionCode(module, action)),
        hardLock: findHardLock(role, module, action)?.lock ?? null,
      })),
    );
    return { role, version, cells, isHeldByCaller };
  }

  /** Step 5: what a save would do, and to how many people, before the password is asked. */
  async preview(
    user: IAuthUser,
    role: ECompanyRole,
    input: ISaveRoleMatrixInput,
    audit: IAuditContext,
  ): Promise<IRoleMatrixPreview> {
    // An old reading is refused here, before a password is asked for.
    await this.checkVersion(this.prisma, role, input, audit);
    const plan = await this.plan(this.prisma, user, role, input);
    return {
      switchedOn: plan.switchedOn,
      switchedOff: plan.switchedOff,
      affectedUserCount: await this.countAffected(this.prisma, role),
    };
  }

  /** Step 6: the cells of the save in one transaction, one audit line each. */
  async save(
    user: IAuthUser,
    role: ECompanyRole,
    input: ISaveRoleMatrixInput,
    { audit, path }: { audit: IAuditContext; path: string },
  ): Promise<IRoleMatrixSaved> {
    try {
      return await this.saveCells(user, role, input, audit);
    } catch (error) {
      if (error instanceof AppException && error.code === EApiErrorCode.CellHardLocked) {
        // A hard lock reached only by a request that did not come from the screen (4.11, kiểm thêm 2).
        await this.auditLog.recordRejection(audit, {
          path,
          attempted: `switch ${(error.mentions ?? []).join('.')} for ${role}`,
          reason: EAuditRejectionReason.HardLock,
          module: EAuditModule.Fin01,
          objectType: EAuditObjectType.Role,
          objectId: role,
          companyId: null,
        });
      }
      throw error;
    }
  }

  private async saveCells(
    user: IAuthUser,
    role: ECompanyRole,
    input: ISaveRoleMatrixInput,
    audit: IAuditContext,
  ): Promise<IRoleMatrixSaved> {
    const actor = await this.scope.findActorName(user);
    const { saved, noticeIds } = await this.prisma.$transaction(async (tx) => {
      if ((await this.checkVersion(tx, role, input, audit)) === 'repeat') {
        return { saved: await this.findLastSave(tx, role), noticeIds: [] };
      }
      const plan = await this.plan(tx, user, role, input);
      if (plan.switchedOn.length + plan.switchedOff.length === 0) {
        // The same save may have gone through since the version was read above.
        if ((await this.checkVersion(tx, role, input, audit)) === 'repeat') {
          return { saved: await this.findLastSave(tx, role), noticeIds: [] };
        }
        // Nothing to log, so nothing that would refuse a page opened before.
        return { saved: { switchedOnCount: 0, switchedOffCount: 0 }, noticeIds: [] };
      }
      const { count } = await tx.companyRoleDefinition.updateMany({
        where: { code: role, version: input.version },
        data: { version: { increment: 1 }, updatedById: user.id },
      });
      if (count === 0) {
        // Another save went first since the version was read above: it is there to read now.
        await this.checkVersion(tx, role, input, audit);
        return { saved: await this.findLastSave(tx, role), noticeIds: [] };
      }
      await tx.rolePermission.deleteMany({
        where: {
          role,
          permissionCode: {
            in: plan.switchedOff.map((cell) => composePermissionCode(cell.module, cell.action)),
          },
        },
      });
      await tx.rolePermission.createMany({
        data: plan.switchedOn.map((cell) => ({
          role,
          permissionCode: composePermissionCode(cell.module, cell.action),
          updatedById: user.id,
        })),
      });
      await this.auditLog.record(
        tx,
        audit,
        [...plan.switchedOn, ...plan.switchedOff].map((cell) => ({
          action: EAuditAction.Update,
          objectType: EAuditObjectType.RolePermission,
          module: EAuditModule.Fin01,
          objectId: `${role}:${composePermissionCode(cell.module, cell.action)}`,
          companyId: null,
          before: { isOn: !cell.isOn },
          after: { isOn: cell.isOn },
        })),
      );
      const told =
        plan.toldAtOnce.length === 0
          ? []
          : await this.notifications.recordForAll(
              tx,
              await this.controlRecipients.findEveryDirector(tx),
              {
                kind: ENotificationKind.RoleCellsSwitchedOnControl,
                payload: {
                  actor,
                  roleName: composeNoticeRoleNames(await findRoleNames(tx), [role]),
                  cells: plan.toldAtOnce.map(({ module, action }) => ({ module, action })),
                  at: new Date().toISOString(),
                },
              },
            );
      return {
        saved: {
          switchedOnCount: plan.switchedOn.length,
          switchedOffCount: plan.switchedOff.length,
        },
        noticeIds: told,
      };
    });
    this.notifications.dispatchAll(noticeIds);
    return saved;
  }

  /**
   * FIN-01 mục 6 dòng 7: the record is every cell of the role. `repeat` for the save its author
   * sends again: the cells already are as it asks.
   */
  private async checkVersion(
    client: Prisma.TransactionClient,
    role: ECompanyRole,
    { version, changes }: ISaveRoleMatrixInput,
    audit: IAuditContext,
  ): Promise<TWriteVerdict> {
    const current = await client.companyRoleDefinition.findUniqueOrThrow({
      where: { code: role },
      select: {
        version: true,
        displayName: true,
        updatedAt: true,
        permissions: { select: { permissionCode: true } },
      },
    });
    if (current.version === version) {
      return 'write';
    }
    const on = new Set(current.permissions.map(({ permissionCode }) => permissionCode));
    return this.versions.settleStale(
      client,
      {
        objectType: EAuditObjectType.RolePermission,
        objectId: composeCellKeys(role),
        actions: [EAuditAction.Update],
        names: [current.displayName],
        updatedAt: current.updatedAt,
      },
      audit,
      changes.every(
        ({ module, action, isOn }) => on.has(composePermissionCode(module, action)) === isOn,
      ),
    );
  }

  /** How many cells the last save of the role switched, as its author was told then. */
  private async findLastSave(
    tx: Prisma.TransactionClient,
    role: ECompanyRole,
  ): Promise<IRoleMatrixSaved> {
    const cells = {
      objectType: EAuditObjectType.RolePermission,
      objectId: { in: composeCellKeys(role) },
      action: EAuditAction.Update,
    };
    const last = await tx.auditLog.findFirst({
      where: cells,
      orderBy: { seq: 'desc' },
      select: { traceId: true },
    });
    const countSwitched = (isOn: boolean): Promise<number> =>
      tx.auditLog.count({
        where: {
          ...cells,
          traceId: last?.traceId ?? null,
          after: { path: ['isOn'], equals: isOn },
        },
      });
    return {
      switchedOnCount: await countSwitched(true),
      switchedOffCount: await countSwitched(false),
    };
  }

  private async plan(
    client: Prisma.TransactionClient,
    user: IAuthUser,
    role: ECompanyRole,
    input: ISaveRoleMatrixInput,
  ): Promise<Extract<TMatrixSavePlan, { isAllowed: true }>> {
    const [current, isRoleHeldByActor] = await Promise.all([
      client.rolePermission.findMany({ where: { role }, select: { permissionCode: true } }),
      this.isHeldBy(client, user, role),
    ]);
    const plan = planMatrixSave({
      role,
      current: current.map(({ permissionCode }) => permissionCode),
      changes: input.changes,
      isRoleHeldByActor,
    });
    if (!plan.isAllowed) {
      throw roleRefusal(plan.code, 'The change breaks a rule of the permission matrix', [
        plan.cell.module,
        plan.cell.action,
      ]);
    }
    return plan;
  }

  /** Whether the user holds the role at any company (QT-40 e). */
  private async isHeldBy(
    client: Prisma.TransactionClient,
    user: IAuthUser,
    role: ECompanyRole,
  ): Promise<boolean> {
    return (await client.userCompanyRole.count({ where: { userId: user.id, role } })) > 0;
  }

  /** Active users holding the role at any company, each counted once (4.11, kiểm thêm 4). */
  private async countAffected(
    client: Prisma.TransactionClient,
    role: ECompanyRole,
  ): Promise<number> {
    return client.user.count({
      where: { ...ACTIVE_USER_WHERE, companyRoles: { some: { role } } },
    });
  }
}
