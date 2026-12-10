import {
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  EPermissionAction,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ALLOW_INACTIVE_COMPANY_KEY } from '../../../common/decorators/allow-inactive-company.decorator';
import { CONFIRM_PASSWORD_KEY } from '../../../common/decorators/confirm-password.decorator';
import { PERMISSION_KEY } from '../../../common/decorators/require-permission.decorator';
import { AppException } from '../../../common/exceptions/app.exception';
import { PermissionsService } from '../../access-control/permissions.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { PasswordConfirmationService } from '../password-confirmation.service';
import { WorkingCompanyService } from '../working-company.service';
import { AccessGuard } from './access.guard';

const COMPANY = { id: 'company-1', code: 'HL', name: 'Hoàn Long', isActive: true };
const user = {
  id: 'user-1',
  email: 'qc@mindra.vn',
  role: 'USER' as const,
  sessionId: 'session-1',
  mustChangePassword: false,
  activeCompanyId: COMPANY.id,
};
const UPDATE_USERS = { module: EAuditModule.Fin01, action: EPermissionAction.Update };

interface IRoute {
  permission?: typeof UPDATE_USERS;
  needsPassword?: boolean;
  mayBeInactive?: boolean;
  method?: string;
  headers?: Record<string, string>;
  signedIn?: boolean;
}

describe('AccessGuard', () => {
  const reflector = new Reflector();
  const permissions = { findHeld: jest.fn() };
  const workingCompany = { findById: jest.fn() };
  const passwordConfirmation = { confirm: jest.fn() };
  const auditLog = { recordRejection: jest.fn() };
  const guard = new AccessGuard(
    reflector,
    permissions as unknown as PermissionsService,
    workingCompany as unknown as WorkingCompanyService,
    passwordConfirmation as unknown as PasswordConfirmationService,
    auditLog as unknown as AuditLogService,
  );

  const check = async ({
    permission,
    needsPassword,
    mayBeInactive,
    method = 'POST',
    headers = { [WORKING_COMPANY_HEADER]: COMPANY.id },
    signedIn = true,
  }: IRoute): Promise<unknown> => {
    jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
      if (key === PERMISSION_KEY) {
        return permission;
      }
      return key === ALLOW_INACTIVE_COMPANY_KEY
        ? mayBeInactive
        : key === CONFIRM_PASSWORD_KEY && needsPassword;
    });
    const request = {
      user: signedIn ? user : undefined,
      method,
      headers,
      originalUrl: '/api/v1/users/42?tab=roles',
      ip: '203.0.113.10',
    };
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    try {
      return await guard.canActivate(context);
    } catch (error) {
      return error instanceof AppException ? error.code : error;
    }
  };

  beforeEach(() => {
    jest.resetAllMocks();
    permissions.findHeld.mockResolvedValue(['FIN-01.view', 'FIN-01.update']);
    workingCompany.findById.mockResolvedValue(COMPANY);
  });

  it('leaves a route alone that asks for nothing', async () => {
    await expect(check({})).resolves.toBe(true);
    expect(permissions.findHeld).not.toHaveBeenCalled();
  });

  it('lets a permitted write through when it names the working company', async () => {
    await expect(check({ permission: UPDATE_USERS })).resolves.toBe(true);
    expect(permissions.findHeld).toHaveBeenCalledWith(user.id, COMPANY.id);
  });

  it('refuses a missing cell and logs the refusal, without the query string', async () => {
    permissions.findHeld.mockResolvedValue(['FIN-01.view']);

    await expect(check({ permission: UPDATE_USERS })).resolves.toBe(EApiErrorCode.PermissionDenied);

    expect(auditLog.recordRejection).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: user.id, companyId: COMPANY.id }),
      {
        path: '/api/v1/users/42',
        attempted: 'FIN-01.update',
        reason: EAuditRejectionReason.MissingPermission,
        module: EAuditModule.Fin01,
      },
    );
  });

  it('refuses a cell held without the View cell of its module', async () => {
    permissions.findHeld.mockResolvedValue(['FIN-01.update']);

    await expect(check({ permission: UPDATE_USERS })).resolves.toBe(EApiErrorCode.PermissionDenied);
  });

  it.each([
    ['another company', { [WORKING_COMPANY_HEADER]: 'company-2' }],
    ['no company', {}],
  ])('refuses a write that names %s', async (_case, headers) => {
    await expect(check({ permission: UPDATE_USERS, headers })).resolves.toBe(
      EApiErrorCode.WorkingCompanyChanged,
    );
  });

  it('refuses a write at an inactive company', async () => {
    workingCompany.findById.mockResolvedValue({ ...COMPANY, isActive: false });

    await expect(check({ permission: UPDATE_USERS })).resolves.toBe(EApiErrorCode.CompanyInactive);
  });

  it('lets an account matter of QT-16.3 b through at an inactive company, still naming it', async () => {
    workingCompany.findById.mockResolvedValue({ ...COMPANY, isActive: false });

    await expect(check({ permission: UPDATE_USERS, mayBeInactive: true })).resolves.toBe(true);
    await expect(
      check({ permission: UPDATE_USERS, mayBeInactive: true, headers: {} }),
    ).resolves.toBe(EApiErrorCode.WorkingCompanyChanged);
  });

  it('asks a read for neither the company header nor an active company', async () => {
    workingCompany.findById.mockResolvedValue({ ...COMPANY, isActive: false });

    await expect(check({ permission: UPDATE_USERS, method: 'GET', headers: {} })).resolves.toBe(
      true,
    );
  });

  it('checks the password last, and only once the request is permitted', async () => {
    const headers = { [WORKING_COMPANY_HEADER]: COMPANY.id, [CONFIRM_PASSWORD_HEADER]: 'secret' };

    await expect(check({ permission: UPDATE_USERS, needsPassword: true, headers })).resolves.toBe(
      true,
    );
    expect(passwordConfirmation.confirm).toHaveBeenCalledWith(
      user,
      'secret',
      expect.objectContaining({ actorId: user.id }),
    );

    permissions.findHeld.mockResolvedValue([]);
    passwordConfirmation.confirm.mockClear();
    await check({ permission: UPDATE_USERS, needsPassword: true, headers });
    expect(passwordConfirmation.confirm).not.toHaveBeenCalled();
  });

  it('refuses a marked route reached without a user', async () => {
    await expect(check({ permission: UPDATE_USERS, signedIn: false })).resolves.toBe(
      EApiErrorCode.Unauthenticated,
    );
  });
});
