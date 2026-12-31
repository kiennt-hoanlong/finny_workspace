import { randomUUID } from 'node:crypto';
import { EApiErrorCode, EAuditAction } from '@finny/shared';
import { LoginFailureReason, LoginResult, OutboxStatus, User, UserStatus } from '@prisma/client';
import { LoginAttemptsService } from '../src/modules/auth/login-attempts.service';
import { NotificationsService } from '../src/modules/notifications/notifications.service';
import {
  createCompany,
  createUser,
  grantRole,
  IActor,
  PASSWORD,
  registerAdmin,
  signIn,
  uniqueEmail,
  waitFor,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { tokenPairSchema } from './support/schemas';

const MINUTE = 60_000;
const WRONG = 'Wrong-passw0rd';
const IP1 = '203.0.113.10';
const IP2 = '203.0.113.20';
const LOCK_SUBJECT = 'Finny: tài khoản bị khóa tạm';
/** What the release before this one stored for its mail about the wrong passwords of an hour. */
const OLD_KIND = 'REPEATED_WRONG_PASSWORDS';
/** Below the five seconds QT-05b added to an answer, far above what a login takes. */
const AT_ONCE_MS = 4000;

const { InvalidCredentials, LoginLockStarted, LoginLocked } = EApiErrorCode;
const times = <T>(count: number, value: T): T[] => Array.from({ length: count }, () => value);
/** An error body without the fields that differ from one request to the next. */
const bodyOf = ({ body }: IReply): object => ({
  ...(body as object),
  timestamp: undefined,
  requestId: undefined,
  retryAfterSeconds: undefined,
});

// QT-05b (count the wrong passwords of an hour over every address, wait five seconds, mail the
// owner) is gone from Release 0. What is left is the lock of a pair, QT-05 and QT-05a.
describe('FIN-01 UC 4.1: wrong passwords count per email and IP address, and in a row only', () => {
  let app: ITestApp;

  /** One login, answered without a wait. */
  const attempt = async (email: string, password: string, ip: string): Promise<IReply> => {
    const startedAt = performance.now();
    const reply = await signIn(app, email, { password, ip });
    expect(performance.now() - startedAt).toBeLessThan(AT_ONCE_MS);
    return reply;
  };
  const fail = (email: string, ip = IP1): Promise<IReply> => attempt(email, WRONG, ip);
  const enter = (email: string, ip = IP1): Promise<IReply> => attempt(email, PASSWORD, ip);
  /** One wrong password after the other, from these addresses. */
  const failFrom = async (email: string, ips: string[]): Promise<IReply[]> => {
    const replies: IReply[] = [];
    for (const ip of ips) {
      replies.push(await fail(email, ip));
    }
    return replies;
  };
  const codesOf = (replies: IReply[]) => replies.map(({ code }) => code);
  /** Every notice was tried once, so what was going to be mailed is mailed. */
  const settled = () =>
    waitFor(
      async () => (await app.prisma.notificationOutbox.count({ where: { attempts: 0 } })) === 0,
    );
  const kindsOf = async (user: User): Promise<string[]> => {
    const notices = await app.prisma.notificationOutbox.findMany({
      where: { recipientUserIds: { has: user.id } },
      orderBy: { createdAt: 'asc' },
      select: { kind: true },
    });
    return notices.map(({ kind }) => kind);
  };
  const expectNoMail = async (): Promise<void> => {
    await settled();
    expect(await app.prisma.notificationOutbox.count()).toBe(0);
    expect(app.outbox).toHaveLength(0);
  };
  const counterOf = (email: string, ip = IP1) =>
    app.prisma.loginFailureCounter.findUnique({
      where: { emailHash_ip: { emailHash: LoginAttemptsService.hashEmail(email), ip } },
    });
  const attemptsOf = (email: string) =>
    app.prisma.loginAttempt.findMany({
      where: { emailInput: email },
      orderBy: { attemptedAt: 'asc' },
    });
  const countLockLines = () =>
    app.prisma.auditLog.count({ where: { action: EAuditAction.TempLock } });
  const userAtWork = async (data: Parameters<typeof createUser>[1] = {}): Promise<User> => {
    const company = await createCompany(app);
    const user = await createUser(app, { defaultCompanyId: company.id, ...data });
    await grantRole(app, user.id, company.id);
    return user;
  };
  /** A user in the list of `admin`: holding a role at the same company. */
  const colleagueOf = async (admin: IActor): Promise<User> => {
    const companyId = admin.user.activeCompany?.id ?? '';
    const user = await createUser(app, { defaultCompanyId: companyId });
    await grantRole(app, user.id, companyId);
    return user;
  };
  const reissue = (admin: IActor, id: string, confirmPassword: string) =>
    app.api.post(`/users/${id}/temporary-password`, {
      token: admin.accessToken,
      companyId: admin.user.activeCompany?.id,
      confirmPassword,
      ip: IP1,
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.refusedAddresses.clear();
    app.outbox.length = 0;
  });

  afterEach(settled);

  afterAll(() => app.close());

  describe('fewer than five in a row from one address', () => {
    /** Four wrong, one right, signed out, one wrong: what QC did for TASK-1574. */
    const reproduce = async (email: string): Promise<void> => {
      expect(codesOf(await failFrom(email, times(4, IP1)))).toEqual(times(4, InvalidCredentials));
      const entered = await enter(email);
      expect(entered.status).toBe(200);
      const { accessToken } = tokenPairSchema.parse(entered.data);
      expect((await app.api.post('/auth/logout', { token: accessToken })).status).toBe(204);
      expect((await fail(email)).code).toBe(InvalidCredentials);
      await expectNoMail();
    };

    it('H69 four wrong, one right, one wrong: no mail, and the owner signs in at once', async () => {
      const user = await userAtWork();

      await reproduce(user.email);
      expect((await enter(user.email)).status).toBe(200);

      expect((await attemptsOf(user.email)).map(({ result }) => result)).toEqual([
        ...times(4, LoginResult.FAILED),
        LoginResult.SUCCESS,
        LoginResult.FAILED,
        LoginResult.SUCCESS,
      ]);
      expect(await countLockLines()).toBe(0);
      await expectNoMail();
      const hash = LoginAttemptsService.hashEmail(user.email);
      expect(await app.redis.keys(`*${hash}*`)).toEqual([]);
    });

    it('H70 the same with a second wrong password instead: the pair is at two', async () => {
      const user = await userAtWork();

      await reproduce(user.email);
      expect((await fail(user.email)).code).toBe(InvalidCredentials);

      expect(await counterOf(user.email)).toMatchObject({ attempts: 2, lockedUntil: null });
      expect(await countLockLines()).toBe(0);
      await expectNoMail();
    });

    it.each([
      ['E122 an email with an account', true],
      ['E112 an email without one', false],
    ])('%s: twenty from five addresses bring neither lock nor mail', async (_name, hasAccount) => {
      const email = hasAccount ? (await userAtWork()).email : uniqueEmail();
      const ips = [1, 2, 3, 4, 5].flatMap((host) => times(4, `203.0.113.${host}`));

      expect(codesOf(await failFrom(email, ips))).toEqual(times(20, InvalidCredentials));

      expect(await attemptsOf(email)).toHaveLength(20);
      expect(await countLockLines()).toBe(0);
      expect((await enter(email, '203.0.113.6')).status).toBe(hasAccount ? 200 : 401);
      await expectNoMail();
    });

    it('R72 a locked account is answered as before, without a mail', async () => {
      const user = await userAtWork({ status: UserStatus.LOCKED });

      const replies = await failFrom(user.email, [IP1, IP1, IP1, IP2, IP2]);
      const right = await enter(user.email);

      expect(codesOf(replies)).toEqual(times(5, InvalidCredentials));
      expect(right).toMatchObject({ status: 403, code: EApiErrorCode.AccountLocked });
      expect(await app.prisma.session.count()).toBe(0);
      await expectNoMail();
    });
  });

  describe('five in a row from one address', () => {
    it('H71 lock the pair for fifteen minutes and send the one lock mail', async () => {
      const user = await userAtWork();

      const replies = await failFrom(user.email, times(5, IP1));
      const lockedFor = ((await counterOf(user.email))?.lockedUntil?.getTime() ?? 0) - Date.now();
      const right = await enter(user.email);

      expect(codesOf(replies)).toEqual([...times(4, InvalidCredentials), LoginLockStarted]);
      expect(right.code).toBe(LoginLocked);
      expect(lockedFor).toBeGreaterThan(14 * MINUTE);
      expect(lockedFor).toBeLessThanOrEqual(15 * MINUTE);
      expect(await countLockLines()).toBe(1);
      await settled();
      expect(app.outbox).toMatchObject([{ to: user.email, subject: LOCK_SUBJECT }]);
      expect(app.outbox[0]?.text).toContain('sau 5 lần nhập sai mật khẩu từ địa chỉ đó');
    });

    it('E111 are answered alike with and without an account', async () => {
      const user = await userAtWork();
      const unknown = uniqueEmail();

      const known = await failFrom(user.email, times(6, IP1));
      const stranger = await failFrom(unknown, times(6, IP1));

      expect(codesOf(known)).toEqual([
        ...times(4, InvalidCredentials),
        LoginLockStarted,
        LoginLocked,
      ]);
      expect(stranger.map(bodyOf)).toEqual(known.map(bodyOf));
      await settled();
      expect(app.outbox).toMatchObject([{ to: user.email, subject: LOCK_SUBJECT }]);
    });

    it('E113 ten at once: one lock, one mail', async () => {
      const user = await userAtWork();

      await Promise.all(
        times(10, null).map(() => signIn(app, user.email, { password: WRONG, ip: IP1 })),
      );

      expect(await countLockLines()).toBe(1);
      const reasons = (await attemptsOf(user.email)).map(({ failureReason }) => failureReason);
      expect(reasons.filter((reason) => reason === LoginFailureReason.WRONG_PASSWORD)).toHaveLength(
        5,
      );
      expect(await kindsOf(user)).toEqual(['TEMP_LOCK']);
    });

    it('E114 two pairs of one account locked at once share one mail', async () => {
      const user = await userAtWork();
      await failFrom(user.email, [...times(4, IP1), ...times(4, IP2)]);

      const replies = await Promise.all([fail(user.email, IP1), fail(user.email, IP2)]);

      expect(codesOf(replies)).toEqual([LoginLockStarted, LoginLockStarted]);
      expect(await countLockLines()).toBe(2);
      expect(await kindsOf(user)).toEqual(['TEMP_LOCK']);
    });

    it('E115 typed where the password is asked for again lock the pair too', async () => {
      const admin = await registerAdmin(app);
      const target = await colleagueOf(admin);
      const owner = await app.prisma.user.findUniqueOrThrow({ where: { id: admin.user.id } });
      await failFrom(owner.email, [IP2, IP2, IP2, '203.0.113.30', '203.0.113.30']);

      const confirmations: IReply[] = [];
      for (let count = 0; count < 5; count += 1) {
        confirmations.push(await reissue(admin, target.id, WRONG));
      }

      expect(codesOf(confirmations).slice(0, 4)).toEqual(
        times(4, EApiErrorCode.PasswordConfirmationWrong),
      );
      expect((await counterOf(owner.email))?.lockedUntil).not.toBeNull();
      expect(await countLockLines()).toBe(1);
      expect(await kindsOf(owner)).toEqual(['TEMP_LOCK']);

      const user = await userAtWork();
      const { accessToken } = tokenPairSchema.parse((await enter(user.email)).data);
      const changes: IReply[] = [];
      for (let count = 0; count < 5; count += 1) {
        changes.push(
          await app.api.post('/auth/change-password', {
            token: accessToken,
            body: { currentPassword: WRONG, newPassword: 'New-passw0rd' },
            ip: IP1,
          }),
        );
      }

      expect(codesOf(changes).slice(0, 4)).toEqual(times(4, EApiErrorCode.CurrentPasswordWrong));
      expect((await counterOf(user.email))?.lockedUntil).not.toBeNull();
      expect(await countLockLines()).toBe(2);
      expect(await kindsOf(user)).toEqual(['TEMP_LOCK']);
    });

    it('E116 stop mattering once an administrator removes the lock', async () => {
      const admin = await registerAdmin(app);
      const target = await colleagueOf(admin);
      await failFrom(target.email, times(5, IP1));

      const removed = await app.api.delete(`/users/${target.id}/temporary-lock`, {
        token: admin.accessToken,
        companyId: admin.user.activeCompany?.id,
      });

      expect(removed.status).toBe(204);
      expect(await counterOf(target.email)).toBeNull();
      expect((await enter(target.email)).status).toBe(200);
    });

    it('R69 lock while the mail server refuses, and the one notice is sent again', async () => {
      const user = await userAtWork();
      app.refusedAddresses.add(user.email);

      const replies = await failFrom(user.email, times(5, IP1));

      expect(replies.at(-1)?.code).toBe(LoginLockStarted);
      await settled();
      expect(app.outbox).toHaveLength(0);
      app.refusedAddresses.clear();
      await waitFor(() => app.outbox.length > 0);
      expect(app.outbox).toMatchObject([{ to: user.email, subject: LOCK_SUBJECT }]);
      expect(await kindsOf(user)).toEqual(['TEMP_LOCK']);
    });
  });

  it('R70 a request over the rate limit does not count', async () => {
    const user = await userAtWork();
    // An address of its own: the count of requests outlives the test in Redis.
    const ip = `2001:db8::${randomUUID().slice(0, 4)}:${randomUUID().slice(0, 4)}`;
    const unlimited = process.env.AUTH_THROTTLE_LIMIT;
    process.env.AUTH_THROTTLE_LIMIT = '1';
    try {
      expect((await fail(user.email, ip)).code).toBe(InvalidCredentials);
      const refused = await fail(user.email, ip);
      expect(refused).toMatchObject({ status: 429, code: EApiErrorCode.RateLimited });
    } finally {
      process.env.AUTH_THROTTLE_LIMIT = unlimited;
    }
    expect(await attemptsOf(user.email)).toHaveLength(1);
    expect(await counterOf(user.email, ip)).toMatchObject({ attempts: 1 });
  });

  describe('what the release with QT-05b left behind', () => {
    const leaveNotice = (user: User) =>
      app.prisma.notificationOutbox.create({
        data: {
          kind: OLD_KIND,
          recipientUserIds: [user.id],
          payload: { failures: 5, addresses: 1 },
          createdAt: new Date(Date.now() - 10 * MINUTE),
        },
      });

    it('E117 E118 its notice takes no place in the hour, and fails for good when sent', async () => {
      const user = await userAtWork();
      const { id } = await leaveNotice(user);

      expect((await failFrom(user.email, times(5, IP1))).at(-1)?.code).toBe(LoginLockStarted);
      await waitFor(() => app.outbox.length > 0);
      expect(await app.get(NotificationsService).deliver(id)).toBe(false);
      // Longer than NOTIFICATION_RETRY_SECONDS: a retry would have come by now.
      await new Promise((resolve) => {
        setTimeout(resolve, 1500);
      });

      expect(await app.prisma.notificationOutbox.findUnique({ where: { id } })).toMatchObject({
        status: OutboxStatus.FAILED,
        attempts: 1,
        lastError: `A notice of kind "${OLD_KIND}" cannot be sent from what is stored`,
      });
      expect(app.outbox).toMatchObject([{ to: user.email, subject: LOCK_SUBJECT }]);
    });

    it('E119 its count in Redis is neither read nor changed', async () => {
      const user = await userAtWork();
      const key = `login-failures:${LoginAttemptsService.hashEmail(user.email)}`;
      for (let count = 0; count < 6; count += 1) {
        await app.redis.zadd(key, Date.now(), `${IP2}|${randomUUID()}`);
      }
      await app.redis.pexpire(key, 40 * MINUTE);

      expect((await fail(user.email)).code).toBe(InvalidCredentials);
      expect((await enter(user.email)).status).toBe(200);

      expect(await app.redis.zcard(key)).toBe(6);
      expect(await app.redis.pttl(key)).toBeLessThanOrEqual(40 * MINUTE);
      await app.redis.del(key);
      await expectNoMail();
    });
  });
});
