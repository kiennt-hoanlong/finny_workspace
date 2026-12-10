import { composePermissionCode, EAuditModule, PERMISSION_CATALOGUE } from '@finny/shared';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

const ROW_STEP = 100;

/**
 * Puts the catalogue of @finny/shared into the `permissions` table at every start. The matrix
 * (`role_permissions`) points at these rows, so a cell exists in the database before a role can
 * be given it. It only adds and reorders: a cell this version does not know belongs to a newer
 * release and must survive a rollback to this one, together with the matrix rows that use it.
 * Dropping a cell for good is a migration.
 */
@Injectable()
export class PermissionSyncService implements OnApplicationBootstrap {
  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap(): Promise<void> {
    return this.sync();
  }

  async sync(): Promise<void> {
    const modules = Object.keys(PERMISSION_CATALOGUE) as EAuditModule[];
    const cells = modules.flatMap((module, row) =>
      PERMISSION_CATALOGUE[module].map((action, column) => ({
        code: composePermissionCode(module, action),
        module,
        action,
        sortOrder: row * ROW_STEP + column,
      })),
    );
    await this.prisma.$transaction(
      cells.map(({ code, ...cell }) =>
        this.prisma.permission.upsert({
          where: { code },
          create: { code, ...cell },
          update: { sortOrder: cell.sortOrder },
        }),
      ),
    );
  }
}
