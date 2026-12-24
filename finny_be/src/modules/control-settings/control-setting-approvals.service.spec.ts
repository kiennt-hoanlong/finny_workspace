import {
  EApprovalRequestKind,
  EApprovalTargetType,
  EControlSettingKey,
  EPermissionAction,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { ApprovalHandlerRegistry, IStoredApproval } from '../approvals/approval-handlers';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlSettingApprovalsService } from './control-setting-approvals.service';
import { ControlSettingValuesService } from './control-setting-values.service';
import { ControlSettingsService } from './control-settings.service';

const request: IStoredApproval = {
  id: 'r-1',
  kind: EApprovalRequestKind.ControlSettingChange,
  companyId: 'hl',
  targetType: EApprovalTargetType.ControlSetting,
  targetKey: `hl:${EControlSettingKey.PeriodLockDeadlineDay}`,
  data: { key: EControlSettingKey.PeriodLockDeadlineDay, value: 15 },
  requesterId: 'ktt',
  decidedById: 'tgd',
  decidedAt: null,
};

describe('ControlSettingApprovalsService', () => {
  const tx = {} as Prisma.TransactionClient;
  const registry = new ApprovalHandlerRegistry();
  const values = { findValue: jest.fn() };
  const settings = { save: jest.fn() };
  const auditLog = { record: jest.fn() };
  new ControlSettingApprovalsService(
    registry,
    values as unknown as ControlSettingValuesService,
    settings as unknown as ControlSettingsService,
    auditLog as unknown as AuditLogService,
  ).onModuleInit();
  const handler = registry.get(EApprovalRequestKind.ControlSettingChange);

  beforeEach(() => {
    jest.clearAllMocks();
    values.findValue.mockResolvedValue(20);
  });

  it('6a: the requester must still hold "Đổi chính sách"', () => {
    expect(handler.requiredAction).toBe(EPermissionAction.ChangePolicy);
  });

  it('H23: confirming puts the new value in force, logged as a change of FIN-02', async () => {
    await expect(handler.recheck(tx, request)).resolves.toBeNull();

    await expect(handler.apply(tx, request, {} as IAuditContext)).resolves.toEqual([]);

    expect(settings.save).toHaveBeenCalledWith(
      tx,
      'hl',
      EControlSettingKey.PeriodLockDeadlineDay,
      15,
      'tgd',
    );
    const [[, , entry]] = auditLog.record.mock.calls as [[unknown, unknown, object]];
    expect(entry).toMatchObject({ before: { value: 20 }, after: { value: 15 }, module: 'FIN-02' });
  });

  it('H24, H25: a rejection or a withdrawal leaves the value as it was', async () => {
    await handler.discard(tx, request, {} as IAuditContext);

    expect(settings.save).not.toHaveBeenCalled();
  });
});
