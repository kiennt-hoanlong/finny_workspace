import { EApprovalRequestKind, EApprovalRequestStatus, ECompanyStatus } from '@finny/shared';
import { PrismaService } from '../../database/prisma.service';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { ControlSettingValuesService } from '../control-settings/control-setting-values.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ApprovalHandlerRegistry } from './approval-handlers';
import { ApprovalsService } from './approvals.service';

// Created 09:00 28/01/2027 in Vietnam.
const CREATED = new Date('2027-01-28T02:00:00.000Z');
const dayAfter = (days: number): Date => new Date(CREATED.getTime() + days * 86_400_000);

describe('ApprovalsService.remindDue (QT-83 f, Bảng 4.7e dòng 2)', () => {
  const tx = { approvalRequest: { updateMany: jest.fn() } };
  const prisma = {
    approvalRequest: { findMany: jest.fn() },
    company: { findMany: jest.fn() },
    userCompanyRole: { findMany: jest.fn() },
    companyRoleDefinition: { findUnique: jest.fn() },
    serializable: jest.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx)),
  };
  const notifications = { recordForAll: jest.fn(), dispatchAll: jest.fn() };
  const settings = { findReminderDays: jest.fn() };
  const service = new ApprovalsService(
    prisma as unknown as PrismaService,
    new ApprovalHandlerRegistry(),
    {} as PermissionsService,
    {} as AuditLogService,
    notifications as unknown as NotificationsService,
    {} as UploadedFilesService,
    settings as unknown as ControlSettingValuesService,
    {} as LoginAttemptsService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.approvalRequest.findMany.mockResolvedValue([
      {
        id: 'r-1',
        companyId: 'hl',
        company: { id: 'hl', code: 'HL', name: 'Hoàn Long', status: ECompanyStatus.Active },
        kind: EApprovalRequestKind.ControlSettingChange,
        summary: 'Hạn khóa kỳ',
        requesterId: 'ktt',
        status: EApprovalRequestStatus.Pending,
        lastRemindedAt: null,
        createdAt: CREATED,
      },
    ]);
    prisma.company.findMany.mockResolvedValue([
      { id: 'hl', code: 'HL', name: 'Hoàn Long', status: 'ACTIVE', parentCompanyId: null },
    ]);
    prisma.userCompanyRole.findMany.mockResolvedValue([{ userId: 'tgd', companyId: 'hl' }]);
    prisma.companyRoleDefinition.findUnique.mockResolvedValue({ displayName: 'Tổng giám đốc' });
    tx.approvalRequest.updateMany.mockResolvedValue({ count: 1 });
    notifications.recordForAll.mockResolvedValue(['n-1']);
  });

  it('H40: with 3 days set, the decider is reminded on the third day', async () => {
    settings.findReminderDays.mockResolvedValue(new Map([['hl', 3]]));

    await expect(service.remindDue(dayAfter(3))).resolves.toBe(1);
    expect(settings.findReminderDays).toHaveBeenCalledWith(prisma, ['hl']);
  });

  it('E40: with 5 days set, nobody is reminded on the fourth day', async () => {
    settings.findReminderDays.mockResolvedValue(new Map([['hl', 5]]));

    await expect(service.remindDue(dayAfter(4))).resolves.toBe(0);
    expect(notifications.recordForAll).not.toHaveBeenCalled();
  });
});
