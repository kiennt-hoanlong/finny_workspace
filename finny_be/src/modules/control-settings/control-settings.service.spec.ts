import {
  EApprovalBlockedAction,
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalTargetType,
  EControlSettingKey,
} from '@finny/shared';
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { StaleRecordService } from '../access-control/stale-record.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ControlSettingValuesService } from './control-setting-values.service';
import { ControlSettingVersionsService } from './control-setting-versions.service';
import { ControlSettingsService } from './control-settings.service';

const { PeriodLockDeadlineDay, ReminderIntervalDays, CeoConfirmsThresholdChange } =
  EControlSettingKey;
const user = { id: 'ktt', activeCompanyId: 'hl' } as IAuthUser;
const context = { actorId: 'ktt' } as IAuditContext;
const READ_AT = '2027-01-12T03:05:00.000Z';
const SAVED_AT = new Date('2027-01-12T04:00:00.000Z');

describe('ControlSettingsService', () => {
  const tx = {
    companyControlSetting: { create: jest.fn(), updateMany: jest.fn() },
    company: { findUniqueOrThrow: jest.fn() },
    userCompanyRole: { count: jest.fn() },
  };
  const prisma = {
    ...tx,
    serializable: jest.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx)),
  };
  const values = { findValue: jest.fn(), findCurrent: jest.fn() };
  const staleRecords = { describeChange: jest.fn() };
  const approvals = { submit: jest.fn(), findPending: jest.fn() };
  const auditLog = { record: jest.fn() };
  const recipients = { findForCatalogueChange: jest.fn(), findForCeoOption: jest.fn() };
  const notifications = { recordForAll: jest.fn(), dispatchAll: jest.fn() };
  const permissions = { composeActorLabel: jest.fn(), composeHolderLabel: jest.fn() };
  const service = new ControlSettingsService(
    prisma as unknown as PrismaService,
    values as unknown as ControlSettingValuesService,
    new ControlSettingVersionsService(staleRecords as unknown as StaleRecordService),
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
  /** The confirmation switch, the setting's own value and version, then the switch's version. */
  const settingsAre = (
    isConfirmOn: boolean,
    current = 20,
    updatedAt: Date | null = null,
    confirmationUpdatedAt: Date | null = null,
  ) => {
    const valueOf = (key: EControlSettingKey) =>
      key === CeoConfirmsThresholdChange ? Number(isConfirmOn) : current;
    values.findValue.mockImplementation((_client, _companyId, key: EControlSettingKey) =>
      Promise.resolve(valueOf(key)),
    );
    values.findCurrent.mockImplementation((_client, _companyId, key: EControlSettingKey) =>
      Promise.resolve({
        value: valueOf(key),
        updatedAt: key === CeoConfirmsThresholdChange ? confirmationUpdatedAt : updatedAt,
      }),
    );
  };

  const expectNothingWritten = () => {
    expect(tx.companyControlSetting.create).not.toHaveBeenCalled();
    expect(tx.companyControlSetting.updateMany).not.toHaveBeenCalled();
  };

  beforeEach(() => {
    jest.clearAllMocks();
    settingsAre(true);
    tx.companyControlSetting.updateMany.mockResolvedValue({ count: 1 });
    staleRecords.describeChange.mockResolvedValue({
      isOwn: false,
      mentions: ['B', 'CEO', READ_AT],
    });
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
        {
          value: 15,
          reason: 'Rút ngắn',
          expectedUpdatedAt: null,
          expectedConfirmationUpdatedAt: null,
        },
        context,
      );

      expect(tx.companyControlSetting.create).toHaveBeenCalledWith({
        data: { companyId: 'hl', key: PeriodLockDeadlineDay, value: '15', updatedById: 'ktt' },
      });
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
        {
          value: 15,
          reason: 'Rút ngắn',
          expectedUpdatedAt: null,
          expectedConfirmationUpdatedAt: null,
          evidenceFileIds: ['f-1'],
        },
        context,
      );

      expectNothingWritten();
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
        service.changeParameter(
          user,
          PeriodLockDeadlineDay,
          { value, reason: 'x', expectedUpdatedAt: null, expectedConfirmationUpdatedAt: null },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlValueOutOfRange);
      expect(failure?.mentions).toEqual([PeriodLockDeadlineDay]);
    });

    it('R41 (3a): with the confirmation off, an empty reason is refused', async () => {
      settingsAre(false);

      const failure = await failureOf(
        service.changeParameter(
          user,
          PeriodLockDeadlineDay,
          { value: 15, reason: '  ', expectedUpdatedAt: null, expectedConfirmationUpdatedAt: null },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlReasonRequired);
      expectNothingWritten();
    });

    it('US-04 R100: with the confirmation off, a reason over 1.000 characters is refused', async () => {
      settingsAre(false);

      const failure = await failureOf(
        service.changeParameter(
          user,
          PeriodLockDeadlineDay,
          {
            value: 15,
            reason: 'a'.repeat(1001),
            expectedUpdatedAt: null,
            expectedConfirmationUpdatedAt: null,
          },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlReasonTooLong);
      expectNothingWritten();
    });

    it('R43 (3b): a parameter waiting for the CEO takes no change sent around the button', async () => {
      settingsAre(false);
      approvals.findPending.mockResolvedValue([{ id: 'r-1' }]);

      const failure = await failureOf(
        service.changeParameter(
          user,
          PeriodLockDeadlineDay,
          { value: 15, reason: 'x', expectedUpdatedAt: null, expectedConfirmationUpdatedAt: null },
          context,
        ),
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
        service.changeParameter(
          user,
          ReminderIntervalDays,
          { value: 3, reason: 'x', expectedUpdatedAt: null, expectedConfirmationUpdatedAt: null },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlSettingWrongGroup);
    });
  });

  describe('changeCeoOption', () => {
    it('H31: a CEO of the company changes it at once; every CEO and chief accountant is told', async () => {
      await service.changeCeoOption(
        user,
        ReminderIntervalDays,
        { value: 7, expectedUpdatedAt: null },
        context,
      );

      expect(tx.companyControlSetting.create).toHaveBeenCalled();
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
        service.changeCeoOption(
          user,
          ReminderIntervalDays,
          { value: 7, expectedUpdatedAt: null },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.CeoOptionNotCeo);
      expect(failure?.mentions).toEqual(['Hoàn Long']);
      expectNothingWritten();
    });

    it.each([0, 31])('R52 (3a): %p reminder days are refused', async (value) => {
      const failure = await failureOf(
        service.changeCeoOption(
          user,
          ReminderIntervalDays,
          { value, expectedUpdatedAt: null },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlValueOutOfRange);
    });

    it('R53: a switch takes only on or off', async () => {
      const failure = await failureOf(
        service.changeCeoOption(
          user,
          CeoConfirmsThresholdChange,
          { value: 2, expectedUpdatedAt: null },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.ControlValueOutOfRange);
    });
  });

  describe('a value saved since it was read (US-04, 2.3 dòng 6)', () => {
    const save = (expectedUpdatedAt: string | null, value = 15) =>
      service.changeParameter(
        user,
        PeriodLockDeadlineDay,
        { value, reason: 'x', expectedUpdatedAt, expectedConfirmationUpdatedAt: null },
        context,
      );
    const taken = () =>
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'x',
        meta: { target: ['companyId', 'key'] },
      });

    it('H71: writes over the version that was read, and no other', async () => {
      settingsAre(false, 20, SAVED_AT);

      await save(SAVED_AT.toISOString());

      expect(tx.companyControlSetting.updateMany).toHaveBeenCalledWith({
        where: { companyId: 'hl', key: PeriodLockDeadlineDay, updatedAt: SAVED_AT },
        data: { value: '15', updatedById: 'ktt' },
      });
    });

    it.each([
      ['H68 null, saved since', null],
      ['H69 an older one', READ_AT],
    ])('%s: refuses, names who, writes nothing', async (_case, version) => {
      settingsAre(false, 20, SAVED_AT);

      const failure = await failureOf(save(version));

      expect(failure).toMatchObject({
        code: EApiErrorCode.ControlSettingChanged,
        mentions: [PeriodLockDeadlineDay, 'B', 'CEO', READ_AT],
      });
      expectNothingWritten();
      expect(auditLog.record).not.toHaveBeenCalled();
      expect(notifications.recordForAll).not.toHaveBeenCalled();
    });

    it('H77: tells the CEO they saved the option themselves', async () => {
      settingsAre(true, 5, SAVED_AT);
      staleRecords.describeChange.mockResolvedValue({ isOwn: true, mentions: [READ_AT] });

      const failure = await failureOf(
        service.changeCeoOption(
          user,
          ReminderIntervalDays,
          { value: 7, expectedUpdatedAt: READ_AT },
          context,
        ),
      );

      expect(failure).toMatchObject({
        code: EApiErrorCode.ControlSettingChangedByYou,
        mentions: [ReminderIntervalDays, READ_AT],
      });
    });

    it('H73: sends no request made from an older version', async () => {
      settingsAre(true, 20, SAVED_AT);

      const failure = await failureOf(save(null));

      expect(failure?.code).toBe(EApiErrorCode.ControlSettingChanged);
      expect(approvals.submit).not.toHaveBeenCalled();
    });

    it('E66: a request already waiting is told by the approvals, whatever the version', async () => {
      settingsAre(true, 20, SAVED_AT);
      approvals.findPending.mockResolvedValue([{ id: 'r-1' }]);

      await save(null);

      expect(approvals.submit).toHaveBeenCalledTimes(1);
      expect(staleRecords.describeChange).not.toHaveBeenCalled();
    });

    it('E60: a first save that loses the unique index is judged again', async () => {
      settingsAre(false);
      tx.companyControlSetting.create.mockImplementationOnce(() => {
        settingsAre(false, 20, SAVED_AT);
        throw taken();
      });

      const failure = await failureOf(save(null));

      expect(failure?.code).toBe(EApiErrorCode.ControlSettingChanged);
      expect(prisma.serializable).toHaveBeenCalledTimes(2);
    });

    it('R75: a version of a setting never saved is no version', async () => {
      settingsAre(false);

      await expect(save(READ_AT)).rejects.toBeInstanceOf(BadRequestException);
      expectNothingWritten();
    });
  });

  describe('the confirmation switched since the parameter was read (US-04 V13)', () => {
    const save = (expectedConfirmationUpdatedAt: string | null) =>
      service.changeParameter(
        user,
        PeriodLockDeadlineDay,
        { value: 15, reason: 'x', expectedUpdatedAt: null, expectedConfirmationUpdatedAt },
        context,
      );

    it.each([
      ['E77 off by now', false],
      ['E78 on by now', true],
    ])('%s: names the switch, writes and sends nothing', async (_case, isConfirmOn) => {
      settingsAre(isConfirmOn, 20, null, SAVED_AT);

      const failure = await failureOf(save(READ_AT));

      expect(failure).toMatchObject({
        code: EApiErrorCode.ControlSettingChanged,
        mentions: [CeoConfirmsThresholdChange, 'B', 'CEO', READ_AT],
      });
      expectNothingWritten();
      expect(approvals.submit).not.toHaveBeenCalled();
      expect(auditLog.record).not.toHaveBeenCalled();
    });

    it('E88 tells the caller they switched it themselves', async () => {
      settingsAre(false, 20, null, SAVED_AT);
      staleRecords.describeChange.mockResolvedValue({ isOwn: true, mentions: [READ_AT] });

      expect(await failureOf(save(null))).toMatchObject({
        code: EApiErrorCode.ControlSettingChangedByYou,
        mentions: [CeoConfirmsThresholdChange, READ_AT],
      });
    });

    it('E89 a request already waiting is told first', async () => {
      settingsAre(false, 20, null, SAVED_AT);
      approvals.findPending.mockResolvedValue([{ id: 'r-1' }]);

      expect((await failureOf(save(null)))?.code).toBe(EApiErrorCode.ApprovalTargetLocked);
    });

    it.each([true, false])('H94, H95 the same switch lets it through (on: %p)', async (isOn) => {
      settingsAre(isOn, 20, null, SAVED_AT);

      expect(await failureOf(save(SAVED_AT.toISOString()))).toBeUndefined();
    });
  });
});
