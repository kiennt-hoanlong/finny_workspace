import { Injectable } from '@nestjs/common';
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
    const cells = await this.prisma.rolePermission.findMany({
      where: { roleDefinition: { holders: { some: { userId, companyId } } } },
      distinct: ['permissionCode'],
      orderBy: { permissionCode: 'asc' },
      select: { permissionCode: true },
    });
    return cells.map((cell) => cell.permissionCode);
  }
}
