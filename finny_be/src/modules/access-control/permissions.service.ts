import { ECompanyRole } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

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

  /** Whether the user holds the role at the company, whatever cells it has. */
  async holdsRole(userId: string, companyId: string | null, role: ECompanyRole): Promise<boolean> {
    if (companyId === null) {
      return false;
    }
    const held = await this.prisma.userCompanyRole.count({ where: { userId, companyId, role } });
    return held > 0;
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
