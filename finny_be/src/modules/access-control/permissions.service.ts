import { ECompanyRole, EPermissionAction, hasPermission } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TAccountingModule } from '../../common/decorators/require-accounting-permission.decorator';
import { PrismaService } from '../../database/prisma.service';
import { ILastChange } from '../audit-log/audit-log.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { findRoleAtSave } from './role-at-save';

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The cells switched on for any role the user holds at the company (FIN-01 QT-26 a). Read on
   * every request and never cached: a change of the matrix applies from the next request (QT-33 d).
   */
  async findHeld(userId: string, companyId: string | null): Promise<string[]> {
    if (companyId === null) {
      return [];
    }
    return this.findCells({ userId, companyId });
  }

  /**
   * The cells switched on for any role the user holds at the root company, whatever company the
   * session works in: what a change to the data shared by the group is checked against (QT-32 b).
   */
  async findHeldAtRoot(userId: string): Promise<string[]> {
    return this.findCells({ userId, company: { parentCompanyId: null } });
  }

  /**
   * "The administrator at Hoàn Long" of FIN-01 QT-32: holds the administrator role at the root
   * company, the only one without a parent. Read on every request, like the cells.
   */
  async isRootAdministrator(userId: string): Promise<boolean> {
    const held = await this.prisma.userCompanyRole.count({
      where: { userId, role: ECompanyRole.CompanyAdmin, company: { parentCompanyId: null } },
    });
    return held > 0;
  }

  /**
   * The name of the role that gives the user the cell at the company, the first by the order of
   * the roles when several do: who a control notice says acted (FIN-01 mục 6 dòng 23). `null`
   * when none does. Inside a transaction, pass its client as `db`.
   */
  async findGrantingRoleName(
    userId: string,
    companyId: string,
    permissionCode: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<string | null> {
    const held = await db.userCompanyRole.findFirst({
      where: { userId, companyId, roleDefinition: { permissions: { some: { permissionCode } } } },
      orderBy: { roleDefinition: { sortOrder: 'asc' } },
      select: { roleDefinition: { select: { displayName: true } } },
    });
    return held?.roleDefinition.displayName ?? null;
  }

  /**
   * The role that gives the user the cell at the company, by code, the first in the order of QT-24 a
   * when several do (FIN-01 mục 6 dòng 23); `null` when none does.
   */
  async findGrantingRole(
    userId: string,
    companyId: string,
    permissionCode: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<ECompanyRole | null> {
    const held = await db.userCompanyRole.findFirst({
      where: { userId, companyId, roleDefinition: { permissions: { some: { permissionCode } } } },
      orderBy: { roleDefinition: { sortOrder: 'asc' } },
      select: { role: true },
    });
    return held?.role ?? null;
  }

  /**
   * FIN-01 mục 6 dòng 23: whoever did it, as a control notice names them, "{họ tên} (Kế toán
   * trưởng)", with the role that gave the cell at the company.
   */
  async composeActorLabel(
    db: Prisma.TransactionClient,
    userId: string,
    companyId: string,
    permissionCode: string,
  ): Promise<string> {
    const { name } = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true },
    });
    const role = await this.findGrantingRoleName(userId, companyId, permissionCode, db);
    return role ? `${name} (${role})` : name;
  }

  /** A notice's actor who acted by holding a role, not by a cell: "{họ tên} (Tổng giám đốc)". */
  async composeHolderLabel(
    db: Prisma.TransactionClient,
    userId: string,
    role: ECompanyRole,
  ): Promise<string> {
    const [{ name }, { displayName }] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } }),
      db.companyRoleDefinition.findUniqueOrThrow({
        where: { code: role },
        select: { displayName: true },
      }),
    ]);
    return `${name} (${displayName})`;
  }

  /**
   * For each user, the companies where a role they hold gives the cell. Read with the client of
   * the caller, so a transaction reads it in itself.
   */
  async findCompaniesWithCell(
    db: Prisma.TransactionClient,
    userIds: readonly string[],
    permissionCode: string,
  ): Promise<Map<string, Set<string>>> {
    const held = await db.userCompanyRole.findMany({
      where: {
        userId: { in: [...userIds] },
        roleDefinition: { permissions: { some: { permissionCode } } },
      },
      select: { userId: true, companyId: true },
    });
    const byUser = new Map(userIds.map((id) => [id, new Set<string>()]));
    held.forEach(({ userId, companyId }) => byUser.get(userId)?.add(companyId));
    return byUser;
  }

  /**
   * The active people the guard lets through `RequireAccountingPermission(module, action)` at the
   * company, by id: the cell with the View of its module, and the administrator role at no company.
   * Who a notice about work to do there goes to.
   */
  async findAccountingHolders(
    db: Prisma.TransactionClient,
    companyId: string,
    module: TAccountingModule,
    action: EPermissionAction,
  ): Promise<string[]> {
    const roles = await db.userCompanyRole.findMany({
      where: {
        companyId,
        user: {
          ...ACTIVE_USER_WHERE,
          companyRoles: { none: { role: ECompanyRole.CompanyAdmin } },
        },
      },
      orderBy: { userId: 'asc' },
      select: {
        userId: true,
        roleDefinition: { select: { permissions: { select: { permissionCode: true } } } },
      },
    });
    const heldBy = new Map<string, string[]>();
    roles.forEach(({ userId, roleDefinition }) => {
      const codes = roleDefinition.permissions.map(({ permissionCode }) => permissionCode);
      heldBy.set(userId, [...(heldBy.get(userId) ?? []), ...codes]);
    });
    return [...heldBy]
      .filter(([, held]) => hasPermission(held, module, action))
      .map(([userId]) => userId);
  }

  /** Whether the user holds the role at the company, whatever cells it has. */
  async holdsRole(userId: string, companyId: string | null, role: ECompanyRole): Promise<boolean> {
    if (companyId === null) {
      return false;
    }
    const held = await this.prisma.userCompanyRole.count({ where: { userId, companyId, role } });
    return held > 0;
  }

  /**
   * The roles the user holds at the company, by code, read through the transaction that names
   * them in a refusal.
   */
  async findRolesAt(
    tx: Prisma.TransactionClient,
    userId: string,
    companyId: string,
  ): Promise<ECompanyRole[]> {
    const held = await tx.userCompanyRole.findMany({
      where: { userId, companyId },
      orderBy: { role: 'asc' },
      select: { role: true },
    });
    return held.map(({ role }) => role);
  }

  /** The role a logged change was made by, as it was then: who a "changed since" refusal names. */
  findRoleOfChange(tx: Prisma.TransactionClient, line: ILastChange): Promise<ECompanyRole | null> {
    return findRoleAtSave(tx, line);
  }

  private async findCells(holding: Prisma.UserCompanyRoleWhereInput): Promise<string[]> {
    const cells = await this.prisma.rolePermission.findMany({
      where: { roleDefinition: { holders: { some: holding } } },
      distinct: ['permissionCode'],
      orderBy: { permissionCode: 'asc' },
      select: { permissionCode: true },
    });
    return cells.map((cell) => cell.permissionCode);
  }
}
