import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from './permissions.service';

describe('PermissionsService', () => {
  const prisma = { rolePermission: { findMany: jest.fn() } };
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
});
