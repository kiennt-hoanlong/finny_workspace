import { ENoticeGroup } from '@finny/shared';
import { ConfigService } from '@nestjs/config';
import { OutboxStatus, Prisma } from '@prisma/client';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { MailSendError } from '../../mail/mail-transport';
import { MailService } from '../../mail/mail.service';
import { UsersService } from '../users/users.service';
import { EmailNoticeChannel } from './channels/email-notice.channel';
import { LarkNoticeChannel } from './channels/lark-notice.channel';
import { NoticeChannels } from './channels/notice-channels';
import { ENotificationKind } from './notification-kinds';
import { NotificationsService } from './notifications.service';
import { NoticeQueueService } from './queue/notice-queue.service';
import { NoticeRecorderService } from './queue/notice-recorder.service';

const NOW = new Date('2027-01-05T02:15:00.000Z');
const RETRY_MS = 300_000;
const NOTICE_ID = 'notice-1';
const lockNotice = {
  id: NOTICE_ID,
  kind: ENotificationKind.TemporaryLock,
  status: OutboxStatus.PENDING,
  recipientUserIds: ['user-1'],
  payload: {
    email: 'qc@mindra.vn',
    ip: '113.161.20.15',
    maxAttempts: 5,
    lockedAt: NOW.toISOString(),
    lockedUntil: '2027-01-05T02:20:00.000Z',
  },
};

describe('NotificationsService', () => {
  const prisma = {
    notificationOutbox: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };
  const users = { findEmail: jest.fn() };
  const mail = { send: jest.fn() };
  const lark = { name: 'lark' };
  const recorder = { record: jest.fn() };
  const queue = { nudge: jest.fn() };
  // The real mail channel, so that what reaches the mail service is checked end to end.
  const channels = new NoticeChannels(
    new EmailNoticeChannel(mail as unknown as MailService, users as unknown as UsersService),
    lark as unknown as LarkNoticeChannel,
  );
  const configWith = (webAppUrl: string) =>
    ({
      get: (key: keyof TEnv) => (key === 'WEB_APP_URL' ? webAppUrl : RETRY_MS / 1000),
    }) as unknown as ConfigService<TEnv, true>;
  const serviceWith = (webAppUrl: string) =>
    new NotificationsService(
      prisma as unknown as PrismaService,
      channels,
      recorder as unknown as NoticeRecorderService,
      queue as unknown as NoticeQueueService,
      configWith(webAppUrl),
    );
  let service: NotificationsService;
  let attempts: number;

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: NOW });
    attempts = 0;
    prisma.notificationOutbox.findUnique.mockResolvedValue(lockNotice);
    prisma.notificationOutbox.update.mockImplementation(() => {
      attempts += 1;
      return Promise.resolve({ attempts });
    });
    users.findEmail.mockResolvedValue('qc@mindra.vn');
    service = serviceWith('https://finny.test');
  });

  afterEach(() => {
    service.onModuleDestroy();
    jest.useRealTimers();
  });

  describe('a recorded notice', () => {
    it('is mailed to its recipient and marked sent', async () => {
      await service.deliver(NOTICE_ID);

      expect(mail.send).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'qc@mindra.vn', subject: 'Finny: tài khoản bị khóa tạm' }),
        { idempotencyKey: `notice/${NOTICE_ID}` },
      );
      expect(prisma.notificationOutbox.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: NOTICE_ID },
          data: {
            attempts: { increment: 1 },
            status: OutboxStatus.SENT,
            sentAt: NOW,
            lastError: null,
          },
        }),
      );
    });

    it('is not mailed again once it was sent', async () => {
      prisma.notificationOutbox.findUnique.mockResolvedValue({
        ...lockNotice,
        status: OutboxStatus.SENT,
      });

      await service.deliver(NOTICE_ID);

      expect(mail.send).not.toHaveBeenCalled();
    });

    it('keeps the reason when the mail server refuses it, and tries again five minutes later', async () => {
      mail.send.mockRejectedValueOnce(new Error('connection refused'));

      await service.deliver(NOTICE_ID);
      expect(prisma.notificationOutbox.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: {
            attempts: { increment: 1 },
            status: OutboxStatus.FAILED,
            lastError: 'connection refused',
          },
        }),
      );

      await jest.advanceTimersByTimeAsync(RETRY_MS - 1);
      expect(mail.send).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(1);
      expect(mail.send).toHaveBeenCalledTimes(2);
    });

    it('gives up after three more tries', async () => {
      mail.send.mockRejectedValue(new Error('connection refused'));

      await service.deliver(NOTICE_ID);
      await jest.advanceTimersByTimeAsync(RETRY_MS * 10);

      expect(mail.send).toHaveBeenCalledTimes(4);
    });

    it('keeps a reason even when the failure carries no message', async () => {
      mail.send.mockRejectedValueOnce(Object.assign(new Error(''), { code: 'ECONNREFUSED' }));

      await service.deliver(NOTICE_ID);

      expect(prisma.notificationOutbox.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ lastError: 'ECONNREFUSED' }) as object,
        }),
      );
    });

    it('marks a notice failed whose stored content cannot be read, or that has nobody to go to', async () => {
      prisma.notificationOutbox.findUnique.mockResolvedValueOnce({ ...lockNotice, payload: {} });
      await expect(service.deliver(NOTICE_ID)).resolves.toBe(false);
      users.findEmail.mockResolvedValueOnce(null);
      await service.deliver(NOTICE_ID);

      expect(mail.send).not.toHaveBeenCalled();
      const outcomes = prisma.notificationOutbox.update.mock.calls.map(
        ([{ data }]: [{ data: { status: string; lastError: string } }]) => [
          data.status,
          data.lastError,
        ],
      );
      expect(outcomes[0]?.[0]).toBe(OutboxStatus.FAILED);
      expect(outcomes[1]).toEqual([OutboxStatus.FAILED, 'The notice has no recipient']);
      // Sending these again would fail the same way: no retry is scheduled.
      await jest.advanceTimersByTimeAsync(RETRY_MS * 5);
      expect(prisma.notificationOutbox.update).toHaveBeenCalledTimes(2);
    });

    it('carries one idempotency key on every try, so a retry never mails twice', async () => {
      mail.send.mockRejectedValueOnce(new MailSendError('Resend 500: busy', true));

      await service.deliver(NOTICE_ID);
      await jest.advanceTimersByTimeAsync(RETRY_MS);

      expect(mail.send).toHaveBeenCalledTimes(2);
      expect(mail.send.mock.calls.map(([, options]: unknown[]) => options)).toEqual([
        { idempotencyKey: `notice/${NOTICE_ID}` },
        { idempotencyKey: `notice/${NOTICE_ID}` },
      ]);
      expect(prisma.notificationOutbox.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: OutboxStatus.SENT }) as object,
        }),
      );
    });

    it('carries the same key when the notice is sent twice at once', async () => {
      await Promise.all([service.deliver(NOTICE_ID), service.deliver(NOTICE_ID)]);

      expect(mail.send.mock.calls.map(([, options]: unknown[]) => options)).toEqual([
        { idempotencyKey: `notice/${NOTICE_ID}` },
        { idempotencyKey: `notice/${NOTICE_ID}` },
      ]);
    });

    it('is not tried again when the mail service refuses it for good', async () => {
      mail.send.mockRejectedValue(
        new MailSendError('Resend 422: The domain is not verified', false),
      );

      await expect(service.deliver(NOTICE_ID)).resolves.toBe(false);
      await jest.advanceTimersByTimeAsync(RETRY_MS * 5);

      expect(mail.send).toHaveBeenCalledTimes(1);
      expect(prisma.notificationOutbox.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: OutboxStatus.FAILED,
            lastError: 'Resend 422: The domain is not verified',
          }) as object,
        }),
      );
    });

    it('asks the queue for a pass as it is dispatched: what Lark carries of the change leaves too', () => {
      service.dispatch(NOTICE_ID);

      expect(queue.nudge).toHaveBeenCalledTimes(1);
    });

    it('never fails the caller, whatever goes wrong', async () => {
      prisma.notificationOutbox.findUnique.mockRejectedValue(new Error('database down'));

      await expect(service.deliver(NOTICE_ID)).resolves.toBe(false);
      expect(() => {
        service.dispatch(NOTICE_ID);
      }).not.toThrow();
    });

    it('drops the retries that are still waiting when the application stops', async () => {
      mail.send.mockRejectedValue(new Error('connection refused'));
      await service.deliver(NOTICE_ID);

      service.onModuleDestroy();
      await jest.advanceTimersByTimeAsync(RETRY_MS * 2);

      expect(mail.send).toHaveBeenCalledTimes(1);
    });
  });

  describe('a temporary password', () => {
    const input = {
      userId: 'user-1',
      password: 'Xk7m2Qp9abcd',
      validUntil: new Date('2027-01-06T02:15:00.000Z'),
    };

    it('goes into the mail and nowhere else, to the address found for the account', async () => {
      await expect(service.sendTemporaryPassword(input)).resolves.toBe(true);

      expect(users.findEmail).toHaveBeenCalledWith('user-1');
      expect(mail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'qc@mindra.vn',
          text: expect.stringContaining(input.password) as string,
        }),
        // Sent once and never again: no idempotency key is needed.
        undefined,
      );
      expect(JSON.stringify(prisma.notificationOutbox.create.mock.calls)).not.toContain(
        input.password,
      );
      expect(prisma.notificationOutbox.create).toHaveBeenCalledWith({
        data: {
          kind: ENotificationKind.TemporaryPassword,
          recipientUserIds: ['user-1'],
          payload: { note: 'Đã gửi mật khẩu tạm' },
          attempts: 1,
          status: OutboxStatus.SENT,
          sentAt: NOW,
        },
      });
    });

    it.each([
      ['https://finny.test', 'Hãy đăng nhập Finny tại https://finny.test/login và đổi mật khẩu'],
      ['', 'Hãy đăng nhập và đổi mật khẩu'],
    ])('points to the login page of the address set, "%s"', async (webAppUrl, sentence) => {
      await serviceWith(webAppUrl).sendTemporaryPassword(input);

      expect(mail.send).toHaveBeenCalledWith(
        expect.objectContaining({ text: expect.stringContaining(sentence) as string }),
        undefined,
      );
    });

    it('is marked failed and never tried again when the mail server refuses it', async () => {
      mail.send.mockRejectedValue(new Error('connection refused'));

      await expect(service.sendTemporaryPassword(input)).resolves.toBe(false);
      await jest.advanceTimersByTimeAsync(RETRY_MS * 5);

      expect(mail.send).toHaveBeenCalledTimes(1);
      expect(prisma.notificationOutbox.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          status: OutboxStatus.FAILED,
          lastError: 'connection refused',
        }) as object,
      });
    });
  });

  it('sends the mail about a changed email to the address the notice names', async () => {
    prisma.notificationOutbox.findUnique.mockResolvedValue({
      ...lockNotice,
      kind: ENotificationKind.EmailChanged,
      payload: {
        oldEmail: 'qc@mindra.vn',
        newEmail: 'qc.moi@mindra.vn',
        at: NOW.toISOString(),
        sendTo: 'qc@mindra.vn',
      },
    });
    users.findEmail.mockResolvedValue('qc.moi@mindra.vn');

    await service.deliver(NOTICE_ID);

    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'qc@mindra.vn', subject: 'Finny: email đăng nhập đã đổi' }),
      { idempotencyKey: `notice/${NOTICE_ID}` },
    );
  });

  it('looks for a recent notice among all the kinds that share a quota', async () => {
    prisma.notificationOutbox.count.mockResolvedValue(1);
    const kinds = [ENotificationKind.TemporaryLock, ENotificationKind.RepeatedWrongPasswords];

    await expect(
      service.hasRecent(prisma as unknown as Prisma.TransactionClient, kinds, 'user-1', NOW),
    ).resolves.toBe(true);

    expect(prisma.notificationOutbox.count).toHaveBeenCalledWith({
      where: {
        kind: { in: ['TEMP_LOCK', 'REPEATED_WRONG_PASSWORDS'] },
        recipientUserIds: { has: 'user-1' },
        createdAt: { gt: NOW },
      },
    });
  });

  describe('recording', () => {
    const tx = prisma as unknown as Prisma.TransactionClient;

    it('writes a kind that goes by mail and through Lark once for each, and answers the id of the mail', async () => {
      prisma.notificationOutbox.create.mockResolvedValue({ id: NOTICE_ID });
      recorder.record.mockResolvedValue('queued-1');

      const id = await service.record(tx, {
        kind: ENotificationKind.TemporaryLock,
        recipientUserId: 'user-1',
        payload: lockNotice.payload,
      });

      expect(id).toBe(NOTICE_ID);
      expect(recorder.record).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          kind: ENotificationKind.TemporaryLock,
          group: ENoticeGroup.Task,
        }),
      );
    });

    it('writes a kind only an email can deliver to the outbox alone', async () => {
      prisma.notificationOutbox.create.mockResolvedValue({ id: NOTICE_ID });

      await service.record(tx, {
        kind: ENotificationKind.AccountLocked,
        recipientUserId: 'user-1',
        payload: { at: NOW.toISOString(), isEmergency: false },
      });

      expect(recorder.record).not.toHaveBeenCalled();
    });

    it('hands a kind that goes through Lark only to the queue, with its group and its event', async () => {
      recorder.record.mockResolvedValue('queued-1');
      const event = { key: 'SK-LK-U0012-20270315091530' };

      const id = await service.record(tx, {
        kind: ENotificationKind.LarkLinkConfirmed,
        recipientUserId: 'user-1',
        payload: { accountName: 'Trưởng bộ phận QC' },
        event,
      });

      expect(id).toBe('queued-1');
      expect(prisma.notificationOutbox.create).not.toHaveBeenCalled();
      expect(recorder.record).toHaveBeenCalledWith(tx, {
        kind: ENotificationKind.LarkLinkConfirmed,
        group: ENoticeGroup.Info,
        recipientUserId: 'user-1',
        payload: { accountName: 'Trưởng bộ phận QC' },
        event,
      });
    });

    it('answers an empty id when the queue wrote nothing', async () => {
      recorder.record.mockResolvedValue(null);

      const id = await service.record(tx, {
        kind: ENotificationKind.LarkLinkConfirmed,
        recipientUserId: 'user-1',
        payload: { accountName: 'Trưởng bộ phận QC' },
      });

      expect(id).toBe('');
    });
  });
});
