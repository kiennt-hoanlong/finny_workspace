import { EApiErrorCode, EAuditRejectionReason, EPermissionAction } from '@finny/shared';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { PartnerAccessService, TPartnerAccessRequest } from './partner-access.service';

const { View, Create, Delete } = EPermissionAction;

describe('PartnerAccessService (QT-19)', () => {
  const prisma = { userCompanyRole: { count: jest.fn() } };
  const permissions = { findHeld: jest.fn() };
  const auditLog = { recordRejection: jest.fn() };
  const access = new PartnerAccessService(
    prisma as unknown as PrismaService,
    permissions as unknown as PermissionsService,
    auditLog as unknown as AuditLogService,
  );
  const user = { id: 'user-1', activeCompanyId: 'hoan-long' } as IAuthUser;
  const request = {
    originalUrl: '/api/partners/p-1?x=1',
    headers: {},
    user,
  } as TPartnerAccessRequest;

  const refusal = async (action: EPermissionAction): Promise<unknown> =>
    access.assert(request, user, action).then(
      () => undefined,
      (error: unknown) => error,
    );

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.userCompanyRole.count.mockResolvedValue(0);
  });

  it('lets through a cell held with View at the working company', async () => {
    permissions.findHeld.mockResolvedValue(['FIN-03.view', 'FIN-03.delete']);

    await expect(access.assert(request, user, Delete)).resolves.toBeUndefined();
    expect(permissions.findHeld).toHaveBeenCalledWith('user-1', 'hoan-long');
  });

  it('refuses a cell not held, and logs the refusal without the query string', async () => {
    permissions.findHeld.mockResolvedValue(['FIN-03.view', 'FIN-03.update']);

    const error = await refusal(Delete);

    expect(error).toBeInstanceOf(AppException);
    expect(error).toMatchObject({ code: EApiErrorCode.PermissionDenied });
    expect((error as AppException).getStatus()).toBe(403);
    expect(auditLog.recordRejection).toHaveBeenCalledWith(expect.anything(), {
      path: '/api/partners/p-1',
      attempted: 'FIN-03.delete',
      reason: EAuditRejectionReason.MissingPermission,
      module: 'FIN-03',
    });
  });

  it('refuses an administrator a write, even with the cell from another role (FIN-03 §1)', async () => {
    permissions.findHeld.mockResolvedValue(['FIN-03.view', 'FIN-03.create']);
    prisma.userCompanyRole.count.mockResolvedValue(1);

    expect(await refusal(Create)).toBeInstanceOf(AppException);
    expect(auditLog.recordRejection).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ reason: EAuditRejectionReason.AdministratorRole }),
    );
    await expect(access.assert(request, user, View)).resolves.toBeUndefined();
  });

  // The administrator who uploaded the file is told apart here alone: the routes of an import
  // refuse them before the numbers are read.
  it.each([
    { who: 'who uploaded the file, without the Update cell', uploaderId: 'user-1', sees: true },
    { who: 'who may edit partners', uploaderId: 'user-2', canUpdate: true, sees: true },
    { who: 'anybody else', uploaderId: 'user-2', sees: false },
    { who: 'anybody else, of an import nobody uploaded', uploaderId: null, sees: false },
    {
      who: 'an administrator who uploaded the file',
      uploaderId: 'user-1',
      canUpdate: true,
      isAdministrator: true,
      sees: false,
    },
    {
      who: 'an administrator who may edit partners by another role',
      uploaderId: 'user-2',
      canUpdate: true,
      isAdministrator: true,
      sees: false,
    },
  ])(
    'gives the numbers of the error file of an import as typed to $who: $sees (UC 4.6 step 7, QT-34 b)',
    async ({ uploaderId, canUpdate = false, isAdministrator = false, sees }) => {
      permissions.findHeld.mockResolvedValue([
        'FIN-03.view',
        'FIN-03.create',
        ...(canUpdate ? ['FIN-03.update'] : []),
      ]);
      prisma.userCompanyRole.count.mockResolvedValue(isAdministrator ? 1 : 0);

      await expect(access.seesImportedNumbers(user, uploaderId)).resolves.toBe(sees);
    },
  );
});
