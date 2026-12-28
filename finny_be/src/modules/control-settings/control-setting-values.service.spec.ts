import { EControlSettingKey } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { ControlSettingValuesService } from './control-setting-values.service';

describe('ControlSettingValuesService', () => {
  const companyControlSetting = { findUnique: jest.fn(), findMany: jest.fn() };
  const client = { companyControlSetting } as unknown as Prisma.TransactionClient;
  const service = new ControlSettingValuesService();

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('H31: reads the value the company set', async () => {
    companyControlSetting.findUnique.mockResolvedValue({ value: '7' });

    await expect(
      service.findValue(client, 'hl', EControlSettingKey.ReminderIntervalDays),
    ).resolves.toBe(7);
    expect(companyControlSetting.findUnique).toHaveBeenCalledWith({
      where: { companyId_key: { companyId: 'hl', key: EControlSettingKey.ReminderIntervalDays } },
      select: { value: true },
    });
  });

  it('E42, H20: a company that never set one has the value set at installation', async () => {
    companyControlSetting.findUnique.mockResolvedValue(null);

    await expect(
      service.findValue(client, 'md', EControlSettingKey.ReminderIntervalDays),
    ).resolves.toBe(5);
    await expect(
      service.findValue(client, 'md', EControlSettingKey.PeriodLockDeadlineDay),
    ).resolves.toBe(20);
    await expect(
      service.findValue(client, 'md', EControlSettingKey.CeoConfirmsThresholdChange),
    ).resolves.toBe(1);
  });

  it('US-04 H72: reads the value with its version, none when the company never set one', async () => {
    const updatedAt = new Date('2027-01-12T03:05:00.000Z');
    companyControlSetting.findUnique.mockResolvedValueOnce({ value: '7', updatedAt });
    companyControlSetting.findUnique.mockResolvedValueOnce(null);
    const key = EControlSettingKey.ReminderIntervalDays;

    await expect(service.findCurrent(client, 'hl', key)).resolves.toEqual({ value: 7, updatedAt });
    await expect(service.findCurrent(client, 'md', key)).resolves.toEqual({
      value: 5,
      updatedAt: null,
    });
  });

  it('H41: reads the reminder days of many companies at once, a default for the others', async () => {
    companyControlSetting.findMany.mockResolvedValue([{ companyId: 'md', value: '2' }]);

    const days = await service.findReminderDays(client, ['hl', 'md']);

    expect(days.get('hl')).toBe(5);
    expect(days.get('md')).toBe(2);
  });
});
