import { EApiErrorCode } from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { StaleRecordService } from '../access-control/stale-record.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { EmployeeAccessService } from './employee-access.service';

describe('EmployeeAccessService.assertInCompany (R34)', () => {
  const employee = { findUnique: jest.fn() };
  const userCompanyRole = { count: jest.fn() };
  const auditLog = { recordRejection: jest.fn() };
  const access = new EmployeeAccessService(
    { employee, userCompanyRole } as unknown as PrismaService,
    {} as PermissionsService,
    {} as WorkingCompanyService,
    auditLog as unknown as AuditLogService,
    {} as StaleRecordService,
  );
  const audit = { ...composeSystemAuditContext('USER'), actorId: 'user-1' };

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('lets a record of the working company through', async () => {
    employee.findUnique.mockResolvedValue({ companyId: 'hl' });

    await expect(
      access.assertInCompany('hl', 'emp-1', audit, '/employees/emp-1'),
    ).resolves.toBeUndefined();
    expect(auditLog.recordRejection).not.toHaveBeenCalled();
  });

  it('answers a record of another company the caller holds a role at as not found, and logs it', async () => {
    employee.findUnique.mockResolvedValue({ companyId: 'mdr' });
    userCompanyRole.count.mockResolvedValue(1);

    await expect(access.assertInCompany('hl', 'emp-1', audit, '/employees/emp-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(auditLog.recordRejection).toHaveBeenCalledWith(
      audit,
      expect.objectContaining({ objectId: 'emp-1', companyId: 'mdr', path: '/employees/emp-1' }),
    );
  });

  it('refuses a record of a company the caller holds no role at, and logs it (TASK-1552)', async () => {
    employee.findUnique.mockResolvedValue({ companyId: 'mdr' });
    userCompanyRole.count.mockResolvedValue(0);

    await expect(
      access.assertInCompany('hl', 'emp-1', audit, '/employees/emp-1'),
    ).rejects.toMatchObject({ code: EApiErrorCode.PermissionDenied });
    expect(userCompanyRole.count).toHaveBeenCalledWith({
      where: { userId: 'user-1', companyId: 'mdr' },
    });
    expect(auditLog.recordRejection).toHaveBeenCalledTimes(1);
  });

  it('answers a record that does not exist as not found, logging nothing', async () => {
    employee.findUnique.mockResolvedValue(null);

    await expect(access.assertInCompany('hl', 'emp-1', audit, '/employees/emp-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(auditLog.recordRejection).not.toHaveBeenCalled();
  });
});
