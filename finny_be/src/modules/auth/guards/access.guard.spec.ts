import {
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  ECompanyRole,
  EAuditModule,
  EAuditRejectionReason,
  EPermissionAction,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ALLOW_INACTIVE_COMPANY_KEY } from '../../../common/decorators/allow-inactive-company.decorator';
import { CONFIRM_PASSWORD_KEY } from '../../../common/decorators/confirm-password.decorator';
import { GROUP_ADMINISTRATOR_KEY } from '../../../common/decorators/require-group-administrator.decorator';
import {
  NO_ADMINISTRATOR_KEY,
  REQUIRED_ROLE_KEY,
} from '../../../common/decorators/require-hr-write.decorator';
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
  hasResigned: false,
};
const UPDATE_USERS = { module: EAuditModule.Fin01, action: EPermissionAction.Update };
const VIEW_COMPANIES = { module: EAuditModule.Fin01, action: EPermissionAction.View };
const UPDATE_DEPARTMENTS = { module: EAuditModule.Fin01Hr, action: EPermissionAction.Update };

interface IRoute {
  permission?: { module: EAuditModule; action: EPermissionAction };
  needsPassword?: boolean;
  mayBeInactive?: boolean;
  groupAction?: EPermissionAction;
  refusesAdministrators?: boolean;
  requiredRole?: ECompanyRole;
  method?: string;
  headers?: Record<string, string>;
  signedIn?: boolean;
}

describe('AccessGuard', () => {
  const reflector = new Reflector();
  const permissions = {
    findHeld: jest.fn(),
    findHeldAtRoot: jest.fn(),
    isRootAdministrator: jest.fn(),
    holdsRole: jest.fn(),
  };
  const workingCompany = { findById: jest.fn(), isAdministrator: jest.fn() };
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
    groupAction,
    refusesAdministrators,
    requiredRole,
    method = 'POST',
    headers = { [WORKING_COMPANY_HEADER]: COMPANY.id },
    signedIn = true,
  }: IRoute): Promise<unknown> => {
    jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
      if (key === PERMISSION_KEY) {
        return permission;
      }
      if (key === GROUP_ADMINISTRATOR_KEY) {
        return groupAction;
      }
      if (key === NO_ADMINISTRATOR_KEY) {
        return refusesAdministrators;
      }
      if (key === REQUIRED_ROLE_KEY) {
        return requiredRole;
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
    permissions.isRootAdministrator.mockResolvedValue(false);
    permissions.findHeldAtRoot.mockResolvedValue([]);
    workingCompany.findById.mockResolvedValue(COMPANY);
    workingCompany.isAdministrator.mockResolvedValue(false);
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

  describe('a change to the companies of the group (QT-32)', () => {
    const route = { permission: VIEW_COMPANIES, groupAction: EPermissionAction.Create };

    beforeEach(() => {
      permissions.findHeld.mockResolvedValue(['FIN-01.view']);
      permissions.isRootAdministrator.mockResolvedValue(true);
      permissions.findHeldAtRoot.mockResolvedValue(['FIN-01.view', 'FIN-01.create']);
    });

    it('lets the administrator at the root company through from any working company', async () => {
      await expect(check(route)).resolves.toBe(true);
      expect(permissions.isRootAdministrator).toHaveBeenCalledWith(user.id);
      expect(permissions.findHeldAtRoot).toHaveBeenCalledWith(user.id);
    });

    it('refuses whoever holds the administrator role at no company as a hard lock, logging the cell asked for', async () => {
      permissions.isRootAdministrator.mockResolvedValue(false);
      permissions.findHeld.mockResolvedValue(['FIN-01.view', 'FIN-01.create', 'FIN-01.update']);

      await expect(check(route)).resolves.toBe(EApiErrorCode.PermissionDenied);
      expect(workingCompany.isAdministrator).toHaveBeenCalledWith(user.id);
      expect(auditLog.recordRejection).toHaveBeenCalledTimes(1);
      expect(auditLog.recordRejection).toHaveBeenCalledWith(
        expect.objectContaining({ actorId: user.id }),
        {
          path: '/api/v1/users/42',
          attempted: 'FIN-01.create',
          reason: EAuditRejectionReason.HardLock,
          module: EAuditModule.Fin01,
        },
      );
    });

    it('refuses an administrator of another company only as a missing permission (QT-34 h)', async () => {
      permissions.isRootAdministrator.mockResolvedValue(false);
      workingCompany.isAdministrator.mockResolvedValue(true);

      await expect(check(route)).resolves.toBe(EApiErrorCode.PermissionDenied);
      expect(permissions.findHeldAtRoot).not.toHaveBeenCalled();
      expect(auditLog.recordRejection).toHaveBeenCalledTimes(1);
      expect(auditLog.recordRejection).toHaveBeenCalledWith(expect.anything(), {
        path: '/api/v1/users/42',
        attempted: 'FIN-01.create',
        reason: EAuditRejectionReason.MissingPermission,
        module: EAuditModule.Fin01,
      });
    });

    it.each([
      ['the cell asked for is off', ['FIN-01.view', 'FIN-01.update']],
      ['the View cell is off', ['FIN-01.create']],
    ])(
      'refuses the administrator at the root company when %s there, as a missing permission',
      async (_case, heldAtRoot) => {
        permissions.findHeldAtRoot.mockResolvedValue(heldAtRoot);

        await expect(check(route)).resolves.toBe(EApiErrorCode.PermissionDenied);
        expect(auditLog.recordRejection).toHaveBeenCalledTimes(1);
        expect(auditLog.recordRejection).toHaveBeenCalledWith(expect.anything(), {
          path: '/api/v1/users/42',
          attempted: 'FIN-01.create',
          reason: EAuditRejectionReason.MissingPermission,
          module: EAuditModule.Fin01,
        });
      },
    );

    it.each([EPermissionAction.Update, EPermissionAction.Delete])(
      'reads the %s cell at the root company, not at the working company',
      async (action) => {
        permissions.findHeld.mockResolvedValue(['FIN-01.view']);
        permissions.findHeldAtRoot.mockResolvedValue(['FIN-01.view', `FIN-01.${action}`]);

        await expect(check({ ...route, groupAction: action })).resolves.toBe(true);

        permissions.findHeldAtRoot.mockResolvedValue(['FIN-01.view', 'FIN-01.create']);
        await expect(check({ ...route, groupAction: action })).resolves.toBe(
          EApiErrorCode.PermissionDenied,
        );
        expect(auditLog.recordRejection).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ attempted: `FIN-01.${action}` }),
        );
      },
    );

    it('asks for the View cell at the working company first', async () => {
      permissions.findHeld.mockResolvedValue([]);

      await expect(check(route)).resolves.toBe(EApiErrorCode.PermissionDenied);
      expect(permissions.isRootAdministrator).not.toHaveBeenCalled();
      expect(permissions.findHeldAtRoot).not.toHaveBeenCalled();
    });

    it('still names the working company, which must be active', async () => {
      workingCompany.findById.mockResolvedValue({ ...COMPANY, isActive: false });

      await expect(check(route)).resolves.toBe(EApiErrorCode.CompanyInactive);
      await expect(check({ ...route, headers: {} })).resolves.toBe(
        EApiErrorCode.WorkingCompanyChanged,
      );
    });
  });

  describe('a write on the FIN-01-HR row (QT-31.6)', () => {
    const route = { permission: UPDATE_DEPARTMENTS, refusesAdministrators: true };

    beforeEach(() => {
      permissions.findHeld.mockResolvedValue(['FIN-01-HR.view', 'FIN-01-HR.update']);
    });

    it('lets someone through who holds the cell and no administrator role', async () => {
      await expect(check(route)).resolves.toBe(true);
      expect(workingCompany.isAdministrator).toHaveBeenCalledWith(user.id);
    });

    it('refuses an administrator of any company, though the cell is held, as a hard lock', async () => {
      workingCompany.isAdministrator.mockResolvedValue(true);

      await expect(check(route)).resolves.toBe(EApiErrorCode.PermissionDenied);
      expect(auditLog.recordRejection).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          attempted: 'FIN-01-HR.update',
          reason: EAuditRejectionReason.HardLock,
          module: EAuditModule.Fin01Hr,
        }),
      );
    });

    it('logs a missing cell as such, even for an administrator', async () => {
      permissions.findHeld.mockResolvedValue(['FIN-01-HR.view']);
      workingCompany.isAdministrator.mockResolvedValue(true);

      await expect(check(route)).resolves.toBe(EApiErrorCode.PermissionDenied);
      expect(auditLog.recordRejection).toHaveBeenCalledTimes(1);
      expect(auditLog.recordRejection).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ reason: EAuditRejectionReason.MissingPermission }),
      );
    });
  });

  describe('a write on an employee record (QT-23.1)', () => {
    const route = {
      permission: UPDATE_DEPARTMENTS,
      refusesAdministrators: true,
      requiredRole: ECompanyRole.Hr,
    };

    beforeEach(() => {
      permissions.findHeld.mockResolvedValue(['FIN-01-HR.view', 'FIN-01-HR.update']);
      permissions.holdsRole.mockResolvedValue(true);
    });

    it('lets the holder of the HR role at the working company through', async () => {
      await expect(check(route)).resolves.toBe(true);
      expect(permissions.holdsRole).toHaveBeenCalledWith(user.id, COMPANY.id, ECompanyRole.Hr);
    });

    it('refuses a cell switched on for another role, and logs the refusal (R02)', async () => {
      permissions.holdsRole.mockResolvedValue(false);

      await expect(check(route)).resolves.toBe(EApiErrorCode.PermissionDenied);
      expect(auditLog.recordRejection).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          attempted: 'FIN-01-HR.update',
          reason: EAuditRejectionReason.MissingPermission,
        }),
      );
    });

    it('does not ask about the role on a route that names none', async () => {
      await expect(
        check({ permission: UPDATE_DEPARTMENTS, refusesAdministrators: true }),
      ).resolves.toBe(true);
      expect(permissions.holdsRole).not.toHaveBeenCalled();
    });
  });
});
