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
  const auditLog = { recordRejection: jest.fn() };
  const access = new EmployeeAccessService(
    { employee } as unknown as PrismaService,
    {} as PermissionsService,
    {} as WorkingCompanyService,
    auditLog as unknown as AuditLogService,
    {} as StaleRecordService,
  );
  const audit = composeSystemAuditContext('USER');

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

  it('answers a record of another company as not found, and logs the refusal', async () => {
    employee.findUnique.mockResolvedValue({ companyId: 'mdr' });

    await expect(access.assertInCompany('hl', 'emp-1', audit, '/employees/emp-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(auditLog.recordRejection).toHaveBeenCalledWith(
      audit,
      expect.objectContaining({ objectId: 'emp-1', companyId: 'mdr', path: '/employees/emp-1' }),
    );
  });

  it('answers a record that does not exist as not found, logging nothing', async () => {
    employee.findUnique.mockResolvedValue(null);

    await expect(access.assertInCompany('hl', 'emp-1', audit, '/employees/emp-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(auditLog.recordRejection).not.toHaveBeenCalled();
  });
});
