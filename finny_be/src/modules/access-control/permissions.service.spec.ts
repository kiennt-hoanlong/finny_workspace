import { ECompanyRole } from '@finny/shared';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from './permissions.service';

describe('PermissionsService', () => {
  const prisma = { rolePermission: { findMany: jest.fn() }, userCompanyRole: { count: jest.fn() } };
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
