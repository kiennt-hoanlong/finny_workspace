import { ELarkLinkSource, ENoticeReason, ENoticeStatus } from '@finny/shared';
import { CompanyRole, UserStatus } from '@prisma/client';
import { ELarkFailure } from '../src/lark/lark-error';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import { NotificationsService } from '../src/modules/notifications/notifications.service';
import { NoticeQueueService } from '../src/modules/notifications/queue/notice-queue.service';
import { NoticeSenderService } from '../src/modules/notifications/queue/notice-sender.service';
import { RetentionJobService } from '../src/modules/scheduler/retention-job.service';
import { IGroup, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { larkError } from './support/fake-lark';
import { resign } from './support/resigned';

const MINUTE = 60_000;
/** 09:30 on 10/06/2027 in Viet Nam, the day of the examples of FIN-04. */
const at = (time: string, day = '2027-06-10'): Date => new Date(`${day}T${time}:00+07:00`);
const silent = () => larkError(ELarkFailure.Silent);

/**
 * FIN-04 UC-01 on the real database: the queue of `notices`, with Lark replaced by `FakeLark` and
 * the time of each pass given by the test.
 */
describe('FIN-04 the queue of notices sent through Lark', () => {
  let app: ITestApp;
  let group: IGroup;
  let notifications: NotificationsService;
  let queue: NoticeQueueService;
  let sender: NoticeSenderService;

  /**
   * Moves a notice just recorded to the day of the test: written at `createdAt`, due at once, with
   * its 24 hours running from there. Recording takes the time of the machine.
   */
  const place = async (id: string, createdAt: Date = at('08:59')): Promise<string> => {
    if (id !== '') {
      await app.prisma.notice.update({
        where: { id },
        data: {
          createdAt,
          nextAttemptAt: createdAt,
          deadlineAt: new Date(createdAt.getTime() + 24 * 60 * MINUTE),
        },
      });
    }
    return id;
  };
  /** A notice to one person, as a module records it; `key` names the event. */
  const record = async (
    recipientUserId: string,
    key?: string,
    companyId?: string,
  ): Promise<string> =>
    place(
      await app.prisma.$transaction((tx) =>
        notifications.record(tx, {
          kind: ENotificationKind.LarkLinkConfirmed,
          recipientUserId,
          payload: { accountName: 'Trưởng bộ phận QC' },
          event: { key, companyId },
        }),
      ),
    );
  /** A control notice sent to the CEO of a company. */
  const recordControl = async (
    recipientUserId: string,
    companyId: string,
    key: string,
  ): Promise<string> => place(await recordControlNow(recipientUserId, companyId, key));
  const recordControlNow = (
    recipientUserId: string,
    companyId: string,
    key: string,
  ): Promise<string> =>
    app.prisma.$transaction((tx) =>
      notifications.record(tx, {
        kind: ENotificationKind.LarkLinkChangedControl,
        recipientUserId,
        payload: {
          actor: 'Trưởng bộ phận QC',
          at: at('09:15').toISOString(),
          change: 'UNLINKED_BY_SELF',
          accountName: 'Trưởng bộ phận QC',
          oldLarkName: 'QC',
          newLarkName: null,
        },
        event: { key, companyId, sentByRole: CompanyRole.CEO },
      }),
    );
  const noticeOf = (id: string) => app.prisma.notice.findUniqueOrThrow({ where: { id } });
  const stateOf = () => app.prisma.larkSendState.findUniqueOrThrow({ where: { id: 1 } });
  const alertsOf = (sourceNoticeId: string) =>
    app.prisma.notice.findMany({ where: { sourceNoticeId }, orderBy: { recipientName: 'asc' } });
  const lock = (userId: string, lockedAt: Date) =>
    app.prisma.user.update({
      where: { id: userId },
      data: { status: UserStatus.LOCKED, lockedAt },
    });
  const unlock = (userId: string) =>
    app.prisma.user.update({
      where: { id: userId },
      data: { status: UserStatus.ACTIVE, lockedAt: null },
    });

  beforeAll(async () => {
    app = await startApp();
    notifications = app.get(NotificationsService);
    queue = app.get(NoticeQueueService);
    sender = app.get(NoticeSenderService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.lark.reset();
    group = await setUpGroup(app);
    // Everyone has a Lark account under their login email, unless a test takes it away.
    Object.values(group.people).forEach(({ email, name }) => {
      app.lark.addAccount(email, { name });
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  describe('sending', () => {
    it('sends a new notice on the next pass, as a card with its group, title and text', async () => {
      const id = await record(group.people.qcHead.id);

      await queue.runOnce(at('09:30'));

      const notice = await noticeOf(id);
      expect(notice).toMatchObject({
        status: ENoticeStatus.Sent,
        reason: null,
        sentAt: at('09:30'),
        providerMessageId: 'om_1',
        recipientName: group.people.qcHead.name,
        companyId: null,
      });
      expect(app.lark.messages).toEqual([
        expect.objectContaining({
          tag: 'Thông tin',
          tagColor: 'blue',
          title: 'Finny: tài khoản Lark vừa được liên kết',
          body: 'Tài khoản Lark này vừa được liên kết với Finny của Trưởng bộ phận QC. Không phải bạn? Hãy báo quản trị viên',
          hasButton: false,
        }),
      ]);
    });

    it('A4: finds the account by the login email, whatever the case, and keeps it as a link', async () => {
      app.lark.reset();
      const account = app.lark.addAccount(group.people.qcHead.email.toUpperCase());
      const id = await record(group.people.qcHead.id);

      await queue.runOnce(at('09:30'));

      expect((await noticeOf(id)).status).toBe(ENoticeStatus.Sent);
      expect(app.lark.messages[0]?.to).toBe(`union_id:${account.unionId}`);
      expect(
        await app.prisma.larkLink.findFirstOrThrow({ where: { userId: group.people.qcHead.id } }),
      ).toMatchObject({
        openId: account.openId,
        unionId: account.unionId,
        source: ELarkLinkSource.EmailMatch,
        canSignIn: false,
        createdById: null,
        endedAt: null,
      });
    });

    it('sends to the account a notice names for itself, and looks for no other', async () => {
      const id = await app.prisma.$transaction((tx) =>
        notifications.record(tx, {
          kind: ENotificationKind.LarkLinkEnded,
          recipientUserId: group.people.qcHead.id,
          payload: {
            accountName: 'Trưởng bộ phận QC',
            at: at('09:15').toISOString(),
            isDirector: false,
          },
          event: { larkAccount: 'on_old' },
        }),
      );
      await place(id);
      app.lark.addAccount('old@lark.test', { openId: 'ou_old', unionId: 'on_old' });

      await queue.runOnce(at('09:30'));

      expect((await noticeOf(id)).status).toBe(ENoticeStatus.Sent);
      expect(app.lark.messages[0]?.to).toBe('union_id:on_old');
      expect(await app.prisma.larkLink.count()).toBe(0);
    });

    it('writes one notice when the same event is recorded twice at once', async () => {
      const ids = await Promise.all([
        record(group.people.qcHead.id, 'SK-20270113-0001'),
        record(group.people.qcHead.id, 'SK-20270113-0001'),
        record(group.people.qcHead.id, 'SK-20270113-0001'),
      ]);

      expect(ids.filter((id) => id !== '')).toHaveLength(1);
      expect(await app.prisma.notice.count()).toBe(1);
    });

    it('writes a notice for each company of an event, and one for an event of no company', async () => {
      await record(group.people.qcHead.id, 'SK-1', group.hoanLong.id);
      await record(group.people.qcHead.id, 'SK-1', group.mindra.id);
      await record(group.people.qcHead.id, 'SK-2');
      await record(group.people.qcHead.id, 'SK-2');

      expect(await app.prisma.notice.count()).toBe(3);
    });

    it('writes no notice of the group Thông tin for someone who is locked, and writes a control notice', async () => {
      await lock(group.people.ceoHoanLong.id, at('09:00'));

      const info = await record(group.people.ceoHoanLong.id);
      const control = await recordControl(group.people.ceoHoanLong.id, group.hoanLong.id, 'SK-3');

      expect(info).toBe('');
      expect(control).not.toBe('');
    });

    it('sends the oldest first', async () => {
      const second = await record(group.people.qcHead.id, 'SK-B');
      const first = await record(group.people.strategyHead.id, 'SK-A');
      await place(first, at('09:00'));
      await place(second, at('09:10'));

      await queue.runOnce(at('09:30'));

      const [a, b] = [await noticeOf(first), await noticeOf(second)];
      expect([a.providerMessageId, b.providerMessageId]).toEqual(['om_1', 'om_2']);
    });
  });

  describe('a failure of the notice alone', () => {
    it('E2: nobody on Lark has the email: failed with "Không tìm thấy tài khoản Lark của người nhận", and the administrators are told', async () => {
      app.lark.reset();
      const administrators = await app.prisma.userCompanyRole.findMany({
        where: { role: CompanyRole.COMPANY_ADMIN },
        select: { userId: true, user: { select: { email: true } } },
      });
      administrators.forEach(({ user }) => app.lark.addAccount(user.email));
      const id = await app.prisma.$transaction((tx) =>
        notifications.record(tx, {
          kind: ENotificationKind.LarkLinkChangedControl,
          recipientUserId: group.people.directorMindra.id,
          payload: {
            actor: 'Trưởng bộ phận QC',
            at: at('09:15').toISOString(),
            change: 'UNLINKED_BY_SELF',
            accountName: 'Trưởng bộ phận QC',
            oldLarkName: 'QC',
            newLarkName: null,
          },
          event: { key: 'SK-20270113-0001', sentByRole: CompanyRole.CEO },
        }),
      );
      await place(id, at('09:15'));

      await queue.runOnce(at('09:30'));

      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.RecipientNotFound,
        nextAttemptAt: null,
      });
      const alerts = await alertsOf(id);
      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts[0]).toMatchObject({
        group: 'TASK',
        companyId: null,
        sentByRole: CompanyRole.COMPANY_ADMIN,
        status: ENoticeStatus.Sent,
        title: 'Không gửi được thông báo cho Tổng giám đốc',
        body: 'Thông báo Finny: Finny: thông báo kiểm soát gửi Tổng giám đốc lúc 09:15 10/06/2027 không tới được qua Lark. Lark: Không tìm thấy tài khoản Lark của người nhận. Hãy mở Thông báo đã gửi, xử lý nguyên nhân rồi gửi lại',
        eventKey: `SK-20270113-0001-${group.people.directorMindra.id}-`,
      });
      expect(
        await app.prisma.auditLog.count({ where: { action: 'NOTICE_FAILED', objectId: id } }),
      ).toBe(1);
    });

    it('E3: the account with the email belongs to another user: failed, no link saved, nothing sent', async () => {
      const account = app.lark.addAccount(group.people.qcHead.email);
      await app.prisma.larkLink.create({
        data: {
          userId: group.people.strategyHead.id,
          openId: account.openId,
          unionId: account.unionId,
          source: ELarkLinkSource.Self,
          canSignIn: true,
          displayName: 'Lark',
        },
      });
      const id = await record(group.people.qcHead.id);

      await queue.runOnce(at('09:30'));

      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.LinkedToOtherUser,
      });
      expect(app.lark.messages.filter(({ tag }) => tag === 'Thông tin')).toHaveLength(0);
      expect(await app.prisma.larkLink.count({ where: { userId: group.people.qcHead.id } })).toBe(
        0,
      );
    });

    it('a locked holder gives the account up: the link moves and theirs stays as history', async () => {
      const account = app.lark.addAccount(group.people.qcHead.email);
      await app.prisma.larkLink.create({
        data: {
          userId: group.people.strategyHead.id,
          openId: account.openId,
          unionId: account.unionId,
          source: ELarkLinkSource.Self,
          displayName: 'Lark',
        },
      });
      await lock(group.people.strategyHead.id, at('08:00'));
      const id = await record(group.people.qcHead.id);

      await queue.runOnce(at('09:30'));

      expect((await noticeOf(id)).status).toBe(ENoticeStatus.Sent);
      const links = await app.prisma.larkLink.findMany({ orderBy: { createdAt: 'asc' } });
      expect(links).toHaveLength(2);
      expect(links[0]).toMatchObject({
        userId: group.people.strategyHead.id,
        endReason: 'TAKEN_OVER',
      });
      expect(links[0]?.endedAt).not.toBeNull();
      expect(links[1]).toMatchObject({ userId: group.people.qcHead.id, endedAt: null });
    });

    it('a notice that tells of a failed one sets off nothing more when it fails too', async () => {
      app.lark.reset();
      const id = await record(group.people.qcHead.id);

      await queue.runOnce(at('09:30'));
      await queue.runOnce(at('09:31'));

      const alerts = await alertsOf(id);
      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts.every(({ status }) => status === ENoticeStatus.Failed)).toBe(true);
      expect(await app.prisma.notice.count()).toBe(1 + alerts.length);
    });
  });

  describe('A5: a notice Lark does not answer', () => {
    it('09:30, 09:35, 09:40, 09:45 without an answer while other notices pass: failed, and an administrator is told', async () => {
      const id = await record(group.people.qcHead.id, 'SK-QUIET');
      const pass = async (time: string) => {
        // Another notice passes after each try: the failure is not Lark's as a whole.
        app.lark.failNext(silent(), null);
        const other = await record(group.people.strategyHead.id, `SK-OTHER-${time}`);
        // Written later than the quiet one, so it is sent after it in the same pass.
        await place(other, at(time));
        await queue.runOnce(at(time));
      };

      await pass('09:30');
      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Retrying,
        reason: ENoticeReason.DeliveryUnknown,
        autoRetries: 0,
        firstSilentAt: at('09:30'),
        nextAttemptAt: at('09:35'),
      });

      await queue.runOnce(at('09:34'));
      expect((await noticeOf(id)).autoRetries).toBe(0);

      await pass('09:35');
      await pass('09:40');
      expect(await noticeOf(id)).toMatchObject({ status: ENoticeStatus.Retrying, autoRetries: 2 });

      await pass('09:45');
      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.DeliveryUnknown,
        autoRetries: 3,
      });
      const [alert] = await alertsOf(id);
      expect(alert?.title).toBe(`Chưa rõ thông báo đã tới ${group.people.qcHead.name} chưa`);
      expect((await stateOf()).pausedSince).toBeNull();
    });

    it('sends again under the same key, so a message Lark took late is posted once', async () => {
      const id = await record(group.people.qcHead.id);
      app.lark.failNext(silent());

      await queue.runOnce(at('09:30'));
      await queue.runOnce(at('09:35'));

      expect((await noticeOf(id)).status).toBe(ENoticeStatus.Sent);
      expect(app.lark.sendCalls).toBe(2);
      expect(app.lark.messages).toHaveLength(1);
      expect(app.lark.messages[0]?.uuid).toBe((await noticeOf(id)).sendKey);
    });

    it('is sent again as often as it takes when no connection is made, and counts no retry', async () => {
      const id = await record(group.people.qcHead.id);
      const pass = async (time: string) => {
        app.lark.failNext(larkError(ELarkFailure.Unreachable), null);
        const other = await record(group.people.strategyHead.id, `SK-OTHER-${time}`);
        // Written later than the quiet one, so it is sent after it in the same pass.
        await place(other, at(time));
        await queue.runOnce(at(time));
      };

      for (const time of ['09:30', '09:35', '09:40', '09:45', '09:50']) {
        await pass(time);
      }

      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Retrying,
        reason: ENoticeReason.LarkUnreachable,
        autoRetries: 0,
        firstSilentAt: null,
      });
    });
  });

  describe('pausing when Lark fails as a whole', () => {
    it('"Lark ngừng 4 giờ": three sends in a row without an answer pause sending; one try a minute; everything leaves when Lark is back', async () => {
      const ids: string[] = [];
      for (const [index, person] of [
        group.people.qcHead,
        group.people.strategyHead,
        group.people.salesHead,
        group.people.hrHead,
        group.people.chiefAccountant,
      ].entries()) {
        const id = await record(person.id, `SK-${index}`);
        await place(id, new Date(at('08:50').getTime() + index * 1000));
        ids.push(id);
      }
      app.lark.failure = silent();

      await queue.runOnce(at('09:00'));

      expect(app.lark.sendCalls).toBe(3);
      expect(await stateOf()).toMatchObject({
        pausedSince: at('09:00'),
        pauseReason: ENoticeReason.LarkSilent,
      });
      const statuses = async () =>
        (await Promise.all(ids.map(noticeOf))).map((n) => [n.status, n.reason]);
      expect(await statuses()).toEqual([
        [ENoticeStatus.Retrying, ENoticeReason.DeliveryUnknown],
        [ENoticeStatus.Retrying, ENoticeReason.DeliveryUnknown],
        [ENoticeStatus.Retrying, ENoticeReason.DeliveryUnknown],
        [ENoticeStatus.Waiting, ENoticeReason.LarkSilent],
        [ENoticeStatus.Waiting, ENoticeReason.LarkSilent],
      ]);

      // While paused: one try a minute, always the oldest notice.
      await queue.runOnce(at('09:01'));
      await queue.runOnce(new Date(at('09:01').getTime() + 20_000));
      await queue.runOnce(at('09:02'));
      expect(app.lark.sendCalls).toBe(5);

      // The three that Lark left unanswered at 09:00 fail 55 minutes later. The next oldest is
      // now the one tried each minute; the last one was never tried.
      await queue.runOnce(at('09:55'));
      expect(await statuses()).toEqual([
        [ENoticeStatus.Failed, ENoticeReason.DeliveryUnknown],
        [ENoticeStatus.Failed, ENoticeReason.DeliveryUnknown],
        [ENoticeStatus.Failed, ENoticeReason.DeliveryUnknown],
        [ENoticeStatus.Retrying, ENoticeReason.DeliveryUnknown],
        [ENoticeStatus.Waiting, ENoticeReason.LarkSilent],
      ]);
      expect((await stateOf()).pausedSince).toEqual(at('09:00'));

      app.lark.failure = null;
      await queue.runOnce(at('13:00'));

      expect((await stateOf()).pausedSince).toBeNull();
      // The fourth was left unanswered at 09:55, more than 55 minutes ago: it fails too.
      expect((await statuses()).slice(3)).toEqual([
        [ENoticeStatus.Failed, ENoticeReason.DeliveryUnknown],
        [ENoticeStatus.Sent, null],
      ]);
      // The notices to the administrators about the failed ones waited, and left too.
      const alerts = await app.prisma.notice.findMany({ where: { sourceNoticeId: { in: ids } } });
      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts.every(({ status }) => status === ENoticeStatus.Sent)).toBe(true);
    });

    it('three sends in a row without a connection: each notice says that Lark does not respond, the tried ones too', async () => {
      const ids: string[] = [];
      for (const [index, person] of [
        group.people.qcHead,
        group.people.strategyHead,
        group.people.salesHead,
        group.people.hrHead,
      ].entries()) {
        const id = await record(person.id, `SK-${index}`);
        await place(id, new Date(at('08:50').getTime() + index * 1000));
        ids.push(id);
      }
      app.lark.failure = larkError(ELarkFailure.Unreachable);
      const progress = async () =>
        (await Promise.all(ids.map(noticeOf))).map((n) => [n.status, n.reason]);
      const paused = [
        [ENoticeStatus.Retrying, ENoticeReason.LarkSilent],
        [ENoticeStatus.Retrying, ENoticeReason.LarkSilent],
        [ENoticeStatus.Retrying, ENoticeReason.LarkSilent],
        [ENoticeStatus.Waiting, ENoticeReason.LarkSilent],
      ];

      await queue.runOnce(at('09:00'));
      expect(await progress()).toEqual(paused);

      // The try made each minute while paused leaves its notice with the same reason.
      await queue.runOnce(at('09:01'));
      expect(app.lark.sendCalls).toBe(4);
      expect(await progress()).toEqual(paused);

      app.lark.failure = null;
      await queue.runOnce(at('09:02'));
      expect(await progress()).toEqual(ids.map(() => [ENoticeStatus.Sent, null]));
    });

    it('a refused key pauses sending at once, and a new notice starts out waiting with that reason', async () => {
      const first = await record(group.people.qcHead.id, 'SK-1');
      app.lark.failure = larkError(ELarkFailure.Credentials, 10014);

      await queue.runOnce(at('09:10'));
      // Written after the first one, which stays the one tried while paused.
      const second = await place(await record(group.people.strategyHead.id, 'SK-2'), at('09:10'));
      await queue.runOnce(new Date(at('09:10').getTime() + 5000));

      expect(await stateOf()).toMatchObject({
        pausedSince: at('09:10'),
        pauseReason: ENoticeReason.LarkBadCredentials,
      });
      expect(await noticeOf(first)).toMatchObject({
        status: ENoticeStatus.Retrying,
        reason: ENoticeReason.LarkBadCredentials,
      });
      expect(await noticeOf(second)).toMatchObject({
        status: ENoticeStatus.Waiting,
        reason: ENoticeReason.LarkBadCredentials,
      });
      expect(await app.prisma.notice.count({ where: { sourceNoticeId: { not: null } } })).toBe(0);
    });

    it('E1: without a connection to Lark nothing is tried, and the notice stays "Chờ gửi"', async () => {
      app.lark.isConfigured = false;
      const id = await record(group.people.qcHead.id);

      await queue.runOnce(at('09:10'));

      expect(app.lark.sendCalls).toBe(0);
      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Waiting,
        reason: ENoticeReason.LarkNotConfigured,
      });
      expect((await stateOf()).pauseReason).toBe(ENoticeReason.LarkNotConfigured);

      app.lark.isConfigured = true;
      await queue.runOnce(at('09:12'));

      expect((await noticeOf(id)).status).toBe(ENoticeStatus.Sent);
      expect((await stateOf()).pausedSince).toBeNull();
    });

    it('a refusal of one notice alone ends the pause: Lark answers', async () => {
      const id = await record(group.people.qcHead.id);
      app.lark.failure = larkError(ELarkFailure.Permission, 99991672);
      await queue.runOnce(at('09:10'));
      app.lark.failure = larkError(ELarkFailure.Refused, 230013);

      await queue.runOnce(at('09:12'));

      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.RecipientOutOfScope,
      });
      expect((await stateOf()).pausedSince).toBeNull();
    });

    it('ends the pause when nothing waits for Lark any more', async () => {
      const id = await record(group.people.qcHead.id);
      app.lark.failure = larkError(ELarkFailure.Credentials, 10014);
      await queue.runOnce(at('09:10'));
      await app.prisma.notice.update({
        where: { id },
        data: { deadlineAt: at('09:20') },
      });

      await queue.runOnce(at('09:21'));

      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.WaitedTooLong,
      });
      expect((await stateOf()).pausedSince).toBeNull();
    });
  });

  describe('a recipient who is locked or has resigned', () => {
    it('waits for a locked recipient, and is sent at the unlock with the time locked not counted', async () => {
      const id = await recordControl(group.people.ceoHoanLong.id, group.hoanLong.id, 'SK-1');
      const { deadlineAt } = await noticeOf(id);
      await lock(group.people.ceoHoanLong.id, at('09:00'));

      await queue.runOnce(at('09:30'));

      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Waiting,
        reason: ENoticeReason.RecipientLocked,
        heldSince: at('09:00'),
        nextAttemptAt: null,
      });
      expect(app.lark.messages.filter(({ to }) => to.includes('on_'))).toHaveLength(
        await app.prisma.notice.count({ where: { status: ENoticeStatus.Sent } }),
      );

      await unlock(group.people.ceoHoanLong.id);
      await queue.runOnce(at('11:00'));

      const sent = await noticeOf(id);
      expect(sent.status).toBe(ENoticeStatus.Sent);
      expect(sent.deadlineAt.getTime()).toBe(deadlineAt.getTime() + 2 * 60 * MINUTE);
    });

    it('is sent no more after 14 days locked, also when it had failed', async () => {
      const waiting = await recordControl(group.people.ceoHoanLong.id, group.hoanLong.id, 'SK-1');
      const failed = await recordControl(group.people.ceoHoanLong.id, group.hoanLong.id, 'SK-2');
      await app.prisma.notice.update({
        where: { id: failed },
        data: { status: ENoticeStatus.Failed, reason: ENoticeReason.Rejected, nextAttemptAt: null },
      });
      await lock(group.people.ceoHoanLong.id, at('09:00', '2027-05-27'));

      await queue.runOnce(at('09:00'));

      for (const id of [waiting, failed]) {
        expect(await noticeOf(id)).toMatchObject({
          status: ENoticeStatus.Stopped,
          reason: ENoticeReason.RecipientGone,
        });
      }
    });

    it('is sent no more to someone who resigned everywhere, at once', async () => {
      const id = await record(group.people.qcHead.id);
      await resign(app, group.people.qcHead.id);

      await queue.runOnce(at('09:30'));

      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Stopped,
        reason: ENoticeReason.RecipientGone,
      });
      expect(app.lark.sendCalls).toBe(0);
    });

    it('"Người nhận thay": a control notice whose only recipient is locked goes to the next CEO too, once', async () => {
      const id = await recordControl(group.people.directorMindra.id, group.mindra.id, 'SK-1');
      await lock(group.people.directorMindra.id, at('09:00'));

      await queue.runOnce(at('09:30'));
      await queue.runOnce(at('09:31'));

      const copies = await app.prisma.notice.findMany({
        where: { eventKey: 'SK-1', id: { not: id } },
      });
      expect(copies).toHaveLength(1);
      expect(copies[0]).toMatchObject({
        recipientUserId: group.people.ceoHoanLong.id,
        companyId: group.mindra.id,
        status: ENoticeStatus.Sent,
        title: 'Finny: thông báo kiểm soát',
      });
      expect((await noticeOf(id)).heldSince).toEqual(at('09:00'));
    });
  });

  it('"Hạn lưu": a notice written on 15/03/2027 is kept through 15/03/2037 and removed on 16/03/2037', async () => {
    const id = await place(
      await recordControlNow(group.people.ceoHoanLong.id, group.hoanLong.id, 'SK-OLD'),
      at('23:30', '2027-03-15'),
    );
    const kept = await place(
      await recordControlNow(group.people.ceoHoanLong.id, group.hoanLong.id, 'SK-NEW'),
      at('00:10', '2027-03-16'),
    );
    const retention = app.get(RetentionJobService);

    await retention.run(at('02:00', '2037-03-15'));
    expect(await app.prisma.notice.count({ where: { id: { in: [id, kept] } } })).toBe(2);

    await retention.run(at('02:00', '2037-03-16'));

    expect(await app.prisma.notice.findMany({ select: { id: true } })).toEqual([{ id: kept }]);
  });

  describe('a press of "Gửi lại"', () => {
    const failedNotice = async (): Promise<string> => {
      const id = await record(group.people.qcHead.id);
      await app.prisma.notice.update({
        where: { id },
        data: {
          status: ENoticeStatus.Failed,
          reason: ENoticeReason.RecipientNotFound,
          nextAttemptAt: null,
          deadlineAt: at('09:00'),
        },
      });
      return id;
    };

    it('sends a failed notice and gives it 24 more hours', async () => {
      const id = await failedNotice();

      await expect(sender.sendByHand(id, at('14:00'))).resolves.toEqual({ result: 'sent' });

      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Sent,
        sentAt: at('14:00'),
        deadlineAt: at('14:00', '2027-06-11'),
      });
    });

    it('two presses at once send it once: the other is told someone else did', async () => {
      const id = await failedNotice();

      const results = await Promise.all([
        sender.sendByHand(id, at('14:00')),
        sender.sendByHand(id, at('14:00')),
        sender.sendByHand(id, at('14:00')),
      ]);

      expect(results.filter(({ result }) => result === 'sent')).toHaveLength(1);
      expect(results.filter(({ result }) => result === 'busy')).toHaveLength(2);
      expect(app.lark.messages).toHaveLength(1);
    });

    it('refuses a notice that is not failed', async () => {
      const id = await record(group.people.qcHead.id);

      await expect(sender.sendByHand(id, at('14:00'))).resolves.toEqual({ result: 'busy' });
      expect(app.lark.sendCalls).toBe(0);
    });

    it('stays failed with the new reason when it fails again, and tells no administrator again', async () => {
      const id = await failedNotice();
      app.lark.failure = larkError(ELarkFailure.Refused, 230013);

      await expect(sender.sendByHand(id, at('14:00'))).resolves.toEqual({
        result: 'failed',
        reason: ENoticeReason.RecipientOutOfScope,
      });

      expect((await noticeOf(id)).reason).toBe(ENoticeReason.RecipientOutOfScope);
      expect(await alertsOf(id)).toHaveLength(0);
    });

    it('while sending is paused: nothing is sent, the notice is left to the queue', async () => {
      const id = await failedNotice();
      await app.prisma.larkSendState.update({
        where: { id: 1 },
        data: { pausedSince: at('13:00'), pauseReason: ENoticeReason.LarkSilent },
      });

      await expect(sender.sendByHand(id, at('14:00'))).resolves.toEqual({
        result: 'waiting',
        isPaused: true,
      });

      expect(app.lark.sendCalls).toBe(0);
      expect(await noticeOf(id)).toMatchObject({
        status: ENoticeStatus.Retrying,
        reason: ENoticeReason.LarkSilent,
      });
    });

    it('A8: sends nothing while the recipient is locked; A7: stops the notice of someone who resigned', async () => {
      const id = await failedNotice();
      await lock(group.people.qcHead.id, at('13:00'));

      await expect(sender.sendByHand(id, at('14:00'))).resolves.toEqual({ result: 'locked' });
      expect((await noticeOf(id)).status).toBe(ENoticeStatus.Failed);

      await unlock(group.people.qcHead.id);
      await resign(app, group.people.qcHead.id);

      await expect(sender.sendByHand(id, at('14:05'))).resolves.toEqual({ result: 'stopped' });
      expect((await noticeOf(id)).status).toBe(ENoticeStatus.Stopped);
      expect(app.lark.sendCalls).toBe(0);
    });
  });
});
