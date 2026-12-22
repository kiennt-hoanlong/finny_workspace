import {
  EApprovalBlockedAction,
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalTargetType,
  EControlSettingKey,
} from '@finny/shared';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ControlSettingValuesService } from './control-setting-values.service';
import { ControlSettingsService } from './control-settings.service';

const { PeriodLockDeadlineDay, ReminderIntervalDays, CeoConfirmsThresholdChange } =
  EControlSettingKey;
const user = { id: 'ktt', activeCompanyId: 'hl' } as IAuthUser;
const context = {} as IAuditContext;

describe('ControlSettingsService', () => {
  const tx = {
    companyControlSetting: { upsert: jest.fn() },
    company: { findUniqueOrThrow: jest.fn() },
    userCompanyRole: { count: jest.fn() },
  };
  const prisma = {
    ...tx,
    serializable: jest.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx)),
  };
  const values = { findValue: jest.fn() };
  const approvals = { submit: jest.fn(), findPending: jest.fn() };
  const auditLog = { record: jest.fn() };
  const recipients = { findForCatalogueChange: jest.fn(), findForCeoOption: jest.fn() };
  const notifications = { recordForAll: jest.fn(), dispatchAll: jest.fn() };
  const permissions = { composeActorLabel: jest.fn(), composeHolderLabel: jest.fn() };
  const service = new ControlSettingsService(
    prisma as unknown as PrismaService,
    values as unknown as ControlSettingValuesService,
    approvals as unknown as ApprovalsService,
    auditLog as unknown as AuditLogService,
    recipients as unknown as ControlRecipientsService,
    notifications as unknown as NotificationsService,
    permissions as unknown as PermissionsService,
  );
  const failureOf = async (promise: Promise<unknown>): Promise<AppException | undefined> => {
    try {
      await promise;
      return undefined;
    } catch (error) {
      if (error instanceof AppException) {
        return error;
      }
      throw error;
    }
  };
  /** The confirmation switch, then the setting's own value. */
  const settingsAre = (isConfirmOn: boolean, current = 20) =>
    values.findValue.mockImplementation((_client, _companyId, key: EControlSettingKey) =>
      Promise.resolve(key === CeoConfirmsThresholdChange ? Number(isConfirmOn) : current),
    );

  beforeEach(() => {
    jest.clearAllMocks();
    settingsAre(true);
    approvals.findPending.mockResolvedValue([]);
    approvals.submit.mockResolvedValue(['n-req']);
    tx.company.findUniqueOrThrow.mockResolvedValue({ name: 'Hoàn Long' });
    tx.userCompanyRole.count.mockResolvedValue(1);
    recipients.findForCatalogueChange.mockResolvedValue(['tgd-hl']);
    recipients.findForCeoOption.mockResolvedValue(['tgd-hl', 'tgd-2', 'ktt']);
    notifications.recordForAll.mockResolvedValue(['n-1']);
    permissions.composeActorLabel.mockResolvedValue('A (Kế toán trưởng)');
  });

  describe('changeParameter', () => {
    it('H21: with the confirmation off, the value applies at once and the CEO is told (dòng 8)', async () => {
      settingsAre(false);

      await service.changeParameter(
        user,
        PeriodLockDeadlineDay,
        { value: 15, reason: 'Rút ngắn' },
        context,
      );

      expect(tx.companyControlSetting.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { companyId_key: { companyId: 'hl', key: PeriodLockDeadlineDay } },
          update: { value: '15', updatedById: 'ktt' },
        }),
      );
      expect(approvals.submit).not.toHaveBeenCalled();
      expect(notifications.recordForAll).toHaveBeenCalledWith(
        tx,
        ['tgd-hl'],
        expect.objectContaining({
          payload: expect.objectContaining({ before: 20, after: 15 }) as unknown,
        }),
      );
      expect(notifications.dispatchAll).toHaveBeenCalledWith(['n-1']);
    });

    it('H22: with the confirmation on, the value waits for the CEO and nothing changes yet', async () => {
      await service.changeParameter(
        user,
        PeriodLockDeadlineDay,
        { value: 15, reason: 'Rút ngắn', evidenceFileIds: ['f-1'] },
        context,
      );

      expect(tx.companyControlSetting.upsert).not.toHaveBeenCalled();
      expect(approvals.submit).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          kind: EApprovalRequestKind.ControlSettingChange,
          companyId: 'hl',
          targetType: EApprovalTargetType.ControlSetting,
          targetKey: `hl:${PeriodLockDeadlineDay}`,
          targetLabel: 'Hạn khóa kỳ',
          detail: 'từ ngày 20 sang ngày 15',
          data: { key: PeriodLockDeadlineDay, value: 15 },
          reason: 'Rút ngắn',
          evidenceFileIds: ['f-1'],
          requesterId: 'ktt',
        }),
        context,
      );
      expect(notifications.dispatchAll).toHaveBeenCalledWith(['n-req']);
    });

    it.each([0, 29, 1.5])('R40 (3a): %p days for the lock deadline are refused', async (value) => {
      const failure = await failureOf(
        service.changeParameter(user, PeriodLockDeadlineDay, { value, reason: 'x' }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlValueOutOfRange);
      expect(failure?.mentions).toEqual([PeriodLockDeadlineDay]);
    });

    it('R41 (3a): with the confirmation off, an empty reason is refused', async () => {
      settingsAre(false);

      const failure = await failureOf(
        service.changeParameter(user, PeriodLockDeadlineDay, { value: 15, reason: '  ' }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlReasonRequired);
      expect(tx.companyControlSetting.upsert).not.toHaveBeenCalled();
    });

    it('R43 (3b): a parameter waiting for the CEO takes no change sent around the button', async () => {
      settingsAre(false);
      approvals.findPending.mockResolvedValue([{ id: 'r-1' }]);

      const failure = await failureOf(
        service.changeParameter(user, PeriodLockDeadlineDay, { value: 15, reason: 'x' }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.ApprovalTargetLocked);
      // FIN-21 4.9 1d, MSG-CHUNG-09: the record and what was refused on it.
      expect(failure?.mentions).toEqual([
        EApprovalTargetType.ControlSetting,
        'Hạn khóa kỳ',
        EApprovalBlockedAction.Update,
      ]);
    });

    it('R53: a CEO option is not changed as a parameter', async () => {
      const failure = await failureOf(
        service.changeParameter(user, ReminderIntervalDays, { value: 3, reason: 'x' }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlSettingWrongGroup);
    });
  });

  describe('changeCeoOption', () => {
    it('H31: a CEO of the company changes it at once; every CEO and chief accountant is told', async () => {
      await service.changeCeoOption(user, ReminderIntervalDays, { value: 7 }, context);

      expect(tx.companyControlSetting.upsert).toHaveBeenCalled();
      expect(recipients.findForCeoOption).toHaveBeenCalledWith(tx, 'hl');
      expect(notifications.recordForAll).toHaveBeenCalledWith(
        tx,
        ['tgd-hl', 'tgd-2', 'ktt'],
        expect.objectContaining({
          payload: expect.objectContaining({
            settingKey: ReminderIntervalDays,
            after: 7,
          }) as unknown,
        }),
      );
    });

    it('R50 (2a): someone who is not a CEO of the company is refused', async () => {
      tx.userCompanyRole.count.mockResolvedValue(0);

      const failure = await failureOf(
        service.changeCeoOption(user, ReminderIntervalDays, { value: 7 }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.CeoOptionNotCeo);
      expect(failure?.mentions).toEqual(['Hoàn Long']);
      expect(tx.companyControlSetting.upsert).not.toHaveBeenCalled();
    });

    it.each([0, 31])('R52 (3a): %p reminder days are refused', async (value) => {
      const failure = await failureOf(
        service.changeCeoOption(user, ReminderIntervalDays, { value }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlValueOutOfRange);
    });

    it('R53: a switch takes only on or off', async () => {
      const failure = await failureOf(
        service.changeCeoOption(user, CeoConfirmsThresholdChange, { value: 2 }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlValueOutOfRange);
    });
  });
});
