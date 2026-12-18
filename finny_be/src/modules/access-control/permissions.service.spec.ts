import { ECompanyRole } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from './permissions.service';

describe('PermissionsService', () => {
  const prisma = {
    rolePermission: { findMany: jest.fn() },
    userCompanyRole: { count: jest.fn(), findFirst: jest.fn() },
  };
  const service = new PermissionsService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('reads the cells of the roles held at that one company, each cell once', async () => {
    prisma.rolePermission.findMany.mockResolvedValue([
      { permissionCode: 'FIN-01.view' },
      { permissionCode: 'FIN-03.view' },
    ]);

    await expect(service.findHeld('user-1', 'company-1')).resolves.toEqual([
      'FIN-01.view',
      'FIN-03.view',
    ]);
    expect(prisma.rolePermission.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          roleDefinition: { holders: { some: { userId: 'user-1', companyId: 'company-1' } } },
        },
        distinct: ['permissionCode'],
      }),
    );
  });

  it('names the first role, by the order of the roles, that gives the cell (issue #6)', async () => {
    prisma.userCompanyRole.findFirst.mockResolvedValue({
      roleDefinition: { displayName: 'Kế toán trưởng' },
    });

    await expect(
      service.findGrantingRoleName('user-1', 'company-1', 'FIN-02.change_policy'),
    ).resolves.toBe('Kế toán trưởng');
    expect(prisma.userCompanyRole.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'user-1',
          companyId: 'company-1',
          roleDefinition: { permissions: { some: { permissionCode: 'FIN-02.change_policy' } } },
        },
        orderBy: { roleDefinition: { sortOrder: 'asc' } },
      }),
    );
  });

  it('lists, for each user, the companies where a role gives the cell (issue #14)', async () => {
    const db = {
      userCompanyRole: {
        findMany: jest.fn().mockResolvedValue([
          { userId: 'ceo-hl', companyId: 'hl' },
          { userId: 'ceo-hl', companyId: 'md' },
        ]),
      },
    };

    const seen = await service.findCompaniesWithCell(
      db as unknown as Prisma.TransactionClient,
      ['ceo-hl', 'ceo-md'],
      'FIN-02.view',
    );

    expect([...seen.entries()].map(([id, companies]) => [id, [...companies]])).toEqual([
      ['ceo-hl', ['hl', 'md']],
      ['ceo-md', []],
    ]);
  });

  it('names no role when none gives the cell', async () => {
    prisma.userCompanyRole.findFirst.mockResolvedValue(null);

    await expect(
      service.findGrantingRoleName('user-1', 'company-1', 'FIN-02.change_policy'),
    ).resolves.toBeNull();
  });

  it('holds nothing without a working company, and does not ask the database', async () => {
    await expect(service.findHeld('user-1', null)).resolves.toEqual([]);
    expect(prisma.rolePermission.findMany).not.toHaveBeenCalled();
  });

  it('reads the cells of the roles held at the company without a parent (QT-32)', async () => {
    prisma.rolePermission.findMany.mockResolvedValue([
      { permissionCode: 'FIN-01.create' },
      { permissionCode: 'FIN-01.view' },
    ]);

    await expect(service.findHeldAtRoot('user-1')).resolves.toEqual([
      'FIN-01.create',
      'FIN-01.view',
    ]);
    expect(prisma.rolePermission.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          roleDefinition: {
            holders: { some: { userId: 'user-1', company: { parentCompanyId: null } } },
          },
        },
        distinct: ['permissionCode'],
      }),
    );
  });

  it.each([
    [1, true],
    [0, false],
  ])(
    'reads the administrator role at the company without a parent (QT-32): %i held',
    async (held, isRootAdministrator) => {
      prisma.userCompanyRole.count.mockResolvedValue(held);

      await expect(service.isRootAdministrator('user-1')).resolves.toBe(isRootAdministrator);
      expect(prisma.userCompanyRole.count).toHaveBeenCalledWith({
        where: {
          userId: 'user-1',
          role: ECompanyRole.CompanyAdmin,
          company: { parentCompanyId: null },
        },
      });
    },
  );
});
