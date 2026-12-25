import {
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  EAuditSource,
  EPermissionAction,
} from '@finny/shared';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ScreenAccessService } from './screen-access.service';
import { WorkingCompanyService } from './working-company.service';

const { Fin03 } = EAuditModule;
const { View, Post } = EPermissionAction;
const audit = {
  source: EAuditSource.User,
  actorId: 'user-1',
  companyId: null,
  ip: null,
  userAgent: null,
  traceId: 'trace-1',
  runBy: null,
};

// Who holds which cell, and the line in the log, are covered by test/screen-access.e2e-spec.ts.
describe('ScreenAccessService', () => {
  const permissions = { findHeld: jest.fn() };
  const workingCompany = { isAdministrator: jest.fn(), findCurrentRoleCompanyIds: jest.fn() };
  const auditLog = { recordRejection: jest.fn() };
  const service = new ScreenAccessService(
    permissions as unknown as PermissionsService,
    workingCompany as unknown as WorkingCompanyService,
    auditLog as unknown as AuditLogService,
  );
  const check = async (
    user: Partial<IAuthUser>,
    action: EPermissionAction = View,
  ): Promise<unknown> => {
    try {
      return await service.check(
        user as IAuthUser,
        { module: Fin03, action, path: '/partners' },
        audit,
      );
    } catch (error) {
      return error instanceof AppException ? error.code : error;
    }
  };

  beforeEach(() => {
    jest.resetAllMocks();
    // Every cell read as held: someone who resigned is refused whatever this answers.
    permissions.findHeld.mockResolvedValue(['FIN-03.view']);
    workingCompany.isAdministrator.mockResolvedValue(true);
    workingCompany.findCurrentRoleCompanyIds.mockResolvedValue(['company-1']);
  });

  it('refuses someone who resigned whatever cells are read for them (QT-43.4 e)', async () => {
    await expect(check({ id: 'user-1', hasResigned: true })).resolves.toBe(
      EApiErrorCode.PermissionDenied,
    );

    expect(auditLog.recordRejection).toHaveBeenCalledWith(audit, {
      path: '/partners',
      attempted: 'FIN-03.view',
      reason: EAuditRejectionReason.MissingPermission,
      module: Fin03,
      relatedCompanyIds: ['company-1'],
    });
  });

  it('lets someone who still works through on a cell they hold', async () => {
    await expect(check({ id: 'user-1', hasResigned: false })).resolves.toBeUndefined();

    expect(auditLog.recordRejection).not.toHaveBeenCalled();
  });

  it('refuses a cell the module does not have before anything else, logging nothing', async () => {
    await expect(check({ id: 'user-1', hasResigned: true }, Post)).resolves.toBe(
      EApiErrorCode.ValidationFailed,
    );

    expect(auditLog.recordRejection).not.toHaveBeenCalled();
  });
});
