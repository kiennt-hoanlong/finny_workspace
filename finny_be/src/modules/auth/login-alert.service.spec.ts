import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { LoginAlertService } from './login-alert.service';

const NOW = new Date('2027-01-05T02:15:00.000Z');
const SETTINGS: Record<string, number> = { LOGIN_ALERT_ATTEMPTS: 5, LOGIN_ALERT_DELAY_MS: 5000 };

describe('LoginAlertService', () => {
  const tx = {};
  const prisma = { serializable: jest.fn() };
  const notifications = { hasRecent: jest.fn(), record: jest.fn(), dispatch: jest.fn() };
  const logged = jest.spyOn(Logger.prototype, 'error');
  const service = new LoginAlertService(
    prisma as unknown as PrismaService,
    notifications as unknown as NotificationsService,
    { get: (key: string) => SETTINGS[key] } as unknown as ConfigService<TEnv, true>,
  );
  const settle = (): Promise<unknown> => jest.advanceTimersByTimeAsync(0);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: NOW });
    prisma.serializable.mockImplementation((work: (client: typeof tx) => unknown) => work(tx));
    notifications.hasRecent.mockResolvedValue(false);
    notifications.record.mockResolvedValue('notice-1');
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('saves the notice inside the serializable transaction and mails it after', async () => {
    service.tellOwner('user-1', { count: 5, addresses: 2 });
    await settle();

    expect(prisma.serializable).toHaveBeenCalledTimes(1);
    expect(notifications.record).toHaveBeenCalledWith(tx, {
      kind: ENotificationKind.RepeatedWrongPasswords,
      recipientUserId: 'user-1',
      payload: { failures: 5, addresses: 2 },
    });
    expect(notifications.dispatch).toHaveBeenCalledWith('notice-1');
  });

  it('shares one mail an hour with the temporary lock (QT-05b b)', async () => {
    notifications.hasRecent.mockResolvedValue(true);

    service.tellOwner('user-1', { count: 6, addresses: 2 });
    await settle();

    expect(notifications.hasRecent).toHaveBeenCalledWith(
      tx,
      [ENotificationKind.TemporaryLock, ENotificationKind.RepeatedWrongPasswords],
      'user-1',
      new Date('2027-01-05T01:15:00.000Z'),
    );
    expect(notifications.record).not.toHaveBeenCalled();
    expect(notifications.dispatch).not.toHaveBeenCalled();
  });

  it.each([
    ['below the limit', 'user-1', 4],
    ['without anyone to tell', null, 5],
  ])('does nothing %s', async (_case, userId, count) => {
    service.tellOwner(userId, { count, addresses: 2 });
    await settle();

    expect(prisma.serializable).not.toHaveBeenCalled();
  });

  it('only logs a notice that cannot be saved', async () => {
    prisma.serializable.mockRejectedValue(new Error('no connection'));

    service.tellOwner('user-1', { count: 5, addresses: 2 });
    await settle();

    expect(logged).toHaveBeenCalledWith(expect.stringContaining('no connection'));
  });

  it('holds an answer back for the configured time from the limit on, and not before', async () => {
    const early = jest.fn();
    const late = jest.fn();

    void service.holdBack(4).then(early);
    void service.holdBack(5).then(late);
    await settle();
    expect(early).toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(4999);
    expect(late).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(late).toHaveBeenCalled();
  });
});
