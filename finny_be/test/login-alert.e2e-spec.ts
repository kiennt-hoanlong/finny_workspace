import { randomUUID } from 'node:crypto';
import { EApiErrorCode, EAuditAction } from '@finny/shared';
import {
  EmployeeStatus,
  LoginFailureReason,
  LoginResult,
  OutboxStatus,
  User,
  UserStatus,
} from '@prisma/client';
import { LoginAlertService } from '../src/modules/auth/login-alert.service';
import { LoginAttemptsService } from '../src/modules/auth/login-attempts.service';
import { InitialSetupService } from '../src/modules/setup/initial-setup.service';
import {
  createCompany,
  createEmployee,
  createUser,
  grantRole,
  IActor,
  openSession,
  PASSWORD,
  registerAdmin,
  setUpGroup,
  signIn,
  uniqueEmail,
  waitFor,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { loginLockErrorSchema, tokenPairSchema, userDetailSchema } from './support/schemas';

const LIMIT = Number(process.env.LOGIN_ALERT_ATTEMPTS);
const DELAY_MS = Number(process.env.LOGIN_ALERT_DELAY_MS);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const WRONG = 'Wrong-passw0rd';
const IP1 = '203.0.113.10';
const IP2 = '203.0.113.20';
const IP3 = '203.0.113.30';
const REPEATED = 'REPEATED_WRONG_PASSWORDS';
const TEMP_LOCK = 'TEMP_LOCK';

interface ITry {
  status: number;
  code: string | undefined;
  /** The email was at the limit when this try was answered, so the answer was held back. */
  isHeldBack: boolean;
  reply: IReply;
}

const SUCCESS = { status: 200, isHeldBack: false };
const SUCCESS_LATE = { status: 200, isHeldBack: true };
const wrong = (isHeldBack: boolean) => ({
  status: 401,
  code: EApiErrorCode.InvalidCredentials,
  isHeldBack,
});
const locked = (isHeldBack: boolean) => ({
  status: 429,
  code: EApiErrorCode.LoginLocked,
  isHeldBack,
});
/** An error body without the two fields that differ from one request to the next. */
const bodyOf = ({ body }: IReply): object => ({
  ...(body as object),
  timestamp: undefined,
  requestId: undefined,
});
const hashOf = (email: string): string => LoginAttemptsService.hashEmail(email);
const keyOf = (email: string): string => `login-failures:${hashOf(email)}`;

describe('FIN-01 UC 4.1 step 3f, QT-05b: an email with many wrong passwords within the hour', () => {
  let app: ITestApp;
  let holdBack: jest.SpyInstance<Promise<void>, [number]>;
  let serializable: jest.SpyInstance;

  /**
   * One login. Whether it was held back is read from what the application decided, since a slow
   * machine makes any answer late; that a held one does take the time is checked on the clock.
   */
  const attempt = async (email: string, password: string, ip: string): Promise<ITry> => {
    const startedAt = performance.now();
    const before = holdBack.mock.calls.length;
    const reply = await signIn(app, email, { password, ip });
    const failures = holdBack.mock.calls[before]?.[0] ?? 0;
    const isHeldBack = failures >= LIMIT;
    if (isHeldBack) {
      expect(performance.now() - startedAt).toBeGreaterThanOrEqual(DELAY_MS);
    }
    return { status: reply.status, code: reply.code, isHeldBack, reply };
  };
  const fail = (email: string, ip = IP1): Promise<ITry> => attempt(email, WRONG, ip);
  const enter = (email: string, ip = IP1): Promise<ITry> => attempt(email, PASSWORD, ip);
  /** One wrong password after the other, from these addresses. */
  const failFrom = async (email: string, ips: string[]): Promise<ITry[]> => {
    const tries: ITry[] = [];
    for (const ip of ips) {
      tries.push(await fail(email, ip));
    }
    return tries;
  };
  /** Failures as they stand in Redis, `age` ms old, without going through a login. */
  const seedFailures = async (email: string, ips: string[], age = 0): Promise<void> => {
    for (const ip of ips) {
      await app.redis.zadd(keyOf(email), Date.now() - age, `${ip}|${randomUUID()}`);
    }
    await app.redis.pexpire(keyOf(email), HOUR);
  };
  const failuresOf = (email: string): Promise<number> => app.redis.zcard(keyOf(email));
  /** What follows an answer: the notices being saved, then mailed. */
  const settled = async (): Promise<void> => {
    await Promise.allSettled(serializable.mock.results.map(({ value }) => value as unknown));
    await waitFor(
      async () => (await app.prisma.notificationOutbox.count({ where: { attempts: 0 } })) === 0,
    );
  };
  const noticesOf = async (user: User) => {
    await settled();
    return app.prisma.notificationOutbox.findMany({
      where: { recipientUserIds: { has: user.id }, kind: { in: [REPEATED, TEMP_LOCK] } },
      orderBy: { createdAt: 'asc' },
      select: { kind: true, payload: true, status: true },
    });
  };
  const countNotices = async (): Promise<number> => {
    await settled();
    return app.prisma.notificationOutbox.count();
  };
  const moveNotices = (age: string) =>
    app.prisma
      .$executeRaw`UPDATE "notification_outbox" SET "createdAt" = timezone('UTC', now()) - ${age}::interval`;
  const attemptsOf = (email: string) =>
    app.prisma.loginAttempt.findMany({
      where: { emailInput: email },
      orderBy: { attemptedAt: 'asc' },
    });
  const counterOf = (email: string, ip: string) =>
    app.prisma.loginFailureCounter.findUnique({
      where: { emailHash_ip: { emailHash: hashOf(email), ip } },
    });
  const countLockLines = () =>
    app.prisma.auditLog.count({ where: { action: EAuditAction.TempLock } });
  const userAtWork = async (data: Parameters<typeof createUser>[1] = {}): Promise<User> => {
    const company = await createCompany(app);
    const user = await createUser(app, { defaultCompanyId: company.id, ...data });
    await grantRole(app, user.id, company.id);
    return user;
  };
  const reissue = (admin: IActor, id: string, confirmPassword: string, ip = IP1) =>
    app.api.post(`/users/${id}/temporary-password`, {
      token: admin.accessToken,
      companyId: admin.user.activeCompany?.id,
      confirmPassword,
      ip,
    });
  /** A user in the list of `admin`: holding a role at the same company. */
  const colleagueOf = async (admin: IActor): Promise<User> => {
    const companyId = admin.user.activeCompany?.id ?? '';
    const user = await createUser(app, { defaultCompanyId: companyId });
    await grantRole(app, user.id, companyId);
    return user;
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.refusedAddresses.clear();
    app.outbox.length = 0;
    holdBack = jest.spyOn(app.get(LoginAlertService), 'holdBack');
    serializable = jest.spyOn(app.prisma, 'serializable');
  });

  afterEach(async () => {
    await settled();
    jest.restoreAllMocks();
  });

  afterAll(() => app.close());

  describe('counting over every address', () => {
    it('H30 H34 H31 E47 waits and mails from the fifth on, locks nothing, lets the owner in', async () => {
      const user = await userAtWork();

      const early = await failFrom(user.email, [IP1, IP1, IP1, IP1]);
      const fifth = await fail(user.email, IP2);

      expect(early).toMatchObject([wrong(false), wrong(false), wrong(false), wrong(false)]);
      expect(fifth).toMatchObject(wrong(true));
      expect(await noticesOf(user)).toMatchObject([
        { kind: REPEATED, payload: { failures: 5, addresses: 2 }, status: OutboxStatus.SENT },
      ]);
      expect(app.outbox).toMatchObject([
        {
          to: user.email,
          subject: 'Finny: nhiều lần nhập sai mật khẩu',
          text: 'Email đăng nhập của bạn bị nhập sai mật khẩu 5 lần trong 1 giờ qua, từ 2 địa chỉ IP. Tài khoản không bị khóa. Nếu không phải bạn nhập, hãy báo ngay Tổng giám đốc',
        },
      ]);

      const first = await enter(user.email, IP2);
      expect(first).toMatchObject(SUCCESS_LATE);
      const { accessToken } = tokenPairSchema.parse(first.reply.data);
      await app.api.post('/auth/logout', { token: accessToken });
      expect(await enter(user.email, IP2)).toMatchObject(SUCCESS_LATE);

      expect(await app.prisma.session.count({ where: { userId: user.id } })).toBe(2);
      expect(await app.prisma.auditLog.count({ where: { action: EAuditAction.Login } })).toBe(2);
      expect((await attemptsOf(user.email)).map(({ result }) => result)).toEqual([
        ...Array.from({ length: 5 }, () => LoginResult.FAILED),
        LoginResult.SUCCESS,
        LoginResult.SUCCESS,
      ]);
      expect(await countLockLines()).toBe(0);
      expect(await noticesOf(user)).toHaveLength(1);
    });

    it('E26 H29 four wrong passwords change nothing; the fifth and sixth wait, for one mail', async () => {
      const user = await userAtWork();

      const four = await failFrom(user.email, [IP1, IP1, IP2, IP2]);
      expect(four).toMatchObject([wrong(false), wrong(false), wrong(false), wrong(false)]);
      expect(await countNotices()).toBe(0);

      const more = await failFrom(user.email, [IP1, IP2]);

      expect(more).toMatchObject([wrong(true), wrong(true)]);
      for (const ip of [IP1, IP2]) {
        expect(await counterOf(user.email, ip)).toMatchObject({ attempts: 3, lockedUntil: null });
      }
      expect(await countLockLines()).toBe(0);
      expect(await noticesOf(user)).toMatchObject([{ kind: REPEATED }]);
      expect(await attemptsOf(user.email)).toMatchObject(
        Array.from({ length: 6 }, () => ({ failureReason: LoginFailureReason.WRONG_PASSWORD })),
      );
    });

    it('H32 H33 treats an email without an account the same, and mails nobody', async () => {
      const unknown = uniqueEmail();

      const tries = await failFrom(unknown, [IP1, IP1, IP1, IP1, IP2]);
      const again = await enter(unknown, IP2);

      expect(tries.slice(0, 4)).toMatchObject(Array.from({ length: 4 }, () => wrong(false)));
      expect(tries.at(-1)).toMatchObject(wrong(true));
      expect(again).toMatchObject(wrong(true));
      expect(await attemptsOf(unknown)).toMatchObject(
        Array.from({ length: 6 }, () => ({
          userId: null,
          failureReason: LoginFailureReason.UNKNOWN_EMAIL,
        })),
      );
      expect(await countLockLines()).toBe(0);
      expect(await countNotices()).toBe(0);
      expect(app.outbox).toHaveLength(0);
    });

    it('E30 answers an email with an account and one without word for word alike', async () => {
      const user = await userAtWork();
      const unknown = uniqueEmail();
      const answers: unknown[] = [];

      for (const email of [user.email, unknown]) {
        const fifth = (await failFrom(email, [IP1, IP1, IP1, IP1, IP2])).at(-1);
        answers.push({ ...fifth, reply: undefined, body: fifth && bodyOf(fifth.reply) });
      }

      expect(answers[0]).toMatchObject({ status: 401, isHeldBack: true });
      expect(answers[1]).toEqual(answers[0]);
    });

    it('E38 counts an input that is not an email too', async () => {
      const malformed = `abc-${randomUUID()}`;

      const tries = await failFrom(malformed, [IP1, IP1, IP1, IP2, IP2]);

      expect(tries.map(({ isHeldBack }) => isHeldBack)).toEqual([false, false, false, false, true]);
      expect(tries.at(-1)).toMatchObject(wrong(true));
      expect(await app.prisma.loginAttempt.count({ where: { emailInput: 'không hợp lệ' } })).toBe(
        5,
      );
      expect(await countNotices()).toBe(0);
    });

    it('H35 a right password does not start the hour again, and one address is enough', async () => {
      const user = await userAtWork();

      await failFrom(user.email, [IP1, IP1, IP1, IP1]);
      expect(await enter(user.email, IP1)).toMatchObject(SUCCESS);
      expect(await fail(user.email, IP1)).toMatchObject(wrong(true));

      expect(await counterOf(user.email, IP1)).toMatchObject({ attempts: 1, lockedUntil: null });
      expect(await noticesOf(user)).toMatchObject([
        { kind: REPEATED, payload: { failures: 5, addresses: 1 } },
      ]);
    });

    it('E39 lets the owner in at once after four wrong passwords', async () => {
      const user = await userAtWork();
      await failFrom(user.email, [IP1, IP1, IP2, IP2]);

      expect(await enter(user.email, IP1)).toMatchObject(SUCCESS);
    });

    it('E44 never locks the email, however many addresses it is tried from', async () => {
      const user = await userAtWork();
      const ips = [1, 2, 3, 4, 5].flatMap((host) =>
        Array.from({ length: 4 }, () => `203.0.113.${host}`),
      );

      const tries = await failFrom(user.email, ips);

      expect(tries.slice(4)).toMatchObject(Array.from({ length: 16 }, () => wrong(true)));
      expect(await countLockLines()).toBe(0);
      expect(await enter(user.email, '203.0.113.6')).toMatchObject(SUCCESS_LATE);
      const { status } = await app.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(status).toBe(UserStatus.ACTIVE);
    });

    it('E31 counts every one of six wrong passwords that arrive together, for one mail', async () => {
      const user = await userAtWork();
      await failFrom(user.email, [IP1, IP1, IP2, IP2]);
      holdBack.mockClear();
      const startedAt = performance.now();

      const replies = await Promise.all(
        Array.from({ length: 6 }, async (_, index) => {
          const reply = await signIn(app, user.email, {
            password: WRONG,
            ip: `198.51.100.${index + 1}`,
          });
          return { code: reply.code, ms: performance.now() - startedAt };
        }),
      );

      expect(new Set(replies.map(({ code }) => code))).toEqual(
        new Set([EApiErrorCode.InvalidCredentials]),
      );
      expect(Math.min(...replies.map(({ ms }) => ms))).toBeGreaterThanOrEqual(DELAY_MS);
      // Each got a number of its own.
      expect(holdBack.mock.calls.map(([failures]) => failures).sort((a, b) => a - b)).toEqual([
        5, 6, 7, 8, 9, 10,
      ]);
      expect(await attemptsOf(user.email)).toHaveLength(10);
      expect(await noticesOf(user)).toMatchObject([{ kind: REPEATED }]);
    });
  });

  describe('the hour', () => {
    it.each([
      ['E27 no longer counts failures 61 minutes old', 61, false, 0],
      ['E28 still counts failures 59 minutes old', 59, true, 1],
    ])('%s', async (_name, minutes, isHeldBack, notices) => {
      const user = await userAtWork();
      await seedFailures(user.email, [IP1, IP1, IP2, IP2], minutes * MINUTE);

      expect(await fail(user.email, IP1)).toMatchObject(wrong(isHeldBack));

      expect(await failuresOf(user.email)).toBe(isHeldBack ? 5 : 1);
      expect(await countNotices()).toBe(notices);
    });

    it('E29 stops waiting once all five are over an hour old', async () => {
      const user = await userAtWork();
      await seedFailures(user.email, [IP1, IP1, IP1, IP2, IP2], 61 * MINUTE);

      expect(await enter(user.email)).toMatchObject(SUCCESS);
    });

    it('E46 drops the failures one by one: the first is over an hour old, four are left', async () => {
      const user = await userAtWork();
      await seedFailures(user.email, [IP1], 61 * MINUTE);
      await seedFailures(user.email, [IP1, IP1, IP2, IP2], 59 * MINUTE);

      expect(await enter(user.email)).toMatchObject(SUCCESS);
    });

    it('E53 keeps one key per email, which goes by itself within the hour', async () => {
      const user = await userAtWork();

      await fail(user.email);

      expect(await app.redis.keys(`*${hashOf(user.email)}*`)).toEqual([keyOf(user.email)]);
      const timeLeft = await app.redis.pttl(keyOf(user.email));
      expect(timeLeft).toBeGreaterThan(HOUR - MINUTE);
      expect(timeLeft).toBeLessThanOrEqual(HOUR);
    });
  });

  describe('next to the temporary lock of a pair', () => {
    it('H36 E32 the try that locks sends the lock mail only; tries while locked wait uncounted', async () => {
      const user = await userAtWork();

      const tries = await failFrom(user.email, [IP1, IP1, IP1, IP1, IP1]);

      expect(tries.at(-1)).toMatchObject({
        status: 429,
        code: EApiErrorCode.LoginLockStarted,
        isHeldBack: true,
      });
      expect(await countLockLines()).toBe(1);
      expect(await noticesOf(user)).toMatchObject([{ kind: TEMP_LOCK }]);

      expect(await fail(user.email, IP1)).toMatchObject(locked(true));
      expect(await enter(user.email, IP1)).toMatchObject(locked(true));

      expect(await failuresOf(user.email)).toBe(5);
      expect((await attemptsOf(user.email)).slice(5)).toMatchObject([
        { failureReason: LoginFailureReason.TEMP_LOCKED },
        { failureReason: LoginFailureReason.TEMP_LOCKED },
      ]);
      expect(await noticesOf(user)).toHaveLength(1);
    });

    it('E33 a lock in the hour of a "repeated wrong passwords" mail locks without a mail', async () => {
      const user = await userAtWork();
      await failFrom(user.email, [IP1, IP1, IP2, IP2, IP1, IP2]);
      expect(await noticesOf(user)).toMatchObject([{ kind: REPEATED }]);

      const [, last] = await failFrom(user.email, [IP2, IP2]);

      expect(last?.code).toBe(EApiErrorCode.LoginLockStarted);
      expect((await counterOf(user.email, IP2))?.lockedUntil).not.toBeNull();
      expect(await countLockLines()).toBe(1);
      expect(await noticesOf(user)).toMatchObject([{ kind: REPEATED }]);
    });

    it('E34 a wrong password in the hour of a lock mail brings no second mail', async () => {
      const user = await userAtWork();
      await failFrom(user.email, [IP1, IP1, IP1, IP1, IP1]);

      expect(await fail(user.email, IP2)).toMatchObject(wrong(true));

      expect(await noticesOf(user)).toMatchObject([{ kind: TEMP_LOCK }]);
    });

    it('E35 mails the numbers of that moment once the last mail is over an hour old', async () => {
      const user = await userAtWork();
      await failFrom(user.email, [IP1, IP1, IP1, IP1, IP1]);
      expect(await noticesOf(user)).toHaveLength(1);
      await moveNotices('61 minutes');
      await app.redis.del(keyOf(user.email));
      await app.prisma.loginFailureCounter.deleteMany();
      await seedFailures(user.email, [IP1, IP1, IP2, IP2, IP3, IP3], 10 * MINUTE);

      expect(await fail(user.email, IP2)).toMatchObject(wrong(true));

      expect(await noticesOf(user)).toMatchObject([
        { kind: TEMP_LOCK },
        { kind: REPEATED, payload: { failures: 7, addresses: 3 } },
      ]);
    });

    it('E41 tries made while the pair is locked do not count for the email', async () => {
      const user = await userAtWork();
      await failFrom(user.email, [IP1, IP1, IP1, IP1]);
      await app.redis.del(keyOf(user.email));
      await seedFailures(user.email, [IP1, IP1, IP1, IP1], 61 * MINUTE);

      expect((await fail(user.email, IP1)).code).toBe(EApiErrorCode.LoginLockStarted);
      const whileLocked = await failFrom(user.email, [IP1, IP1, IP1, IP1]);
      expect(whileLocked).toMatchObject(Array.from({ length: 4 }, () => locked(false)));

      expect(await fail(user.email, IP2)).toMatchObject(wrong(false));
      expect(await failuresOf(user.email)).toBe(2);
    });

    it('E42 ten wrong passwords at once from one address: one lock, one mail', async () => {
      const user = await userAtWork();

      await Promise.all(
        Array.from({ length: 10 }, () => signIn(app, user.email, { password: WRONG, ip: IP1 })),
      );

      expect(await countLockLines()).toBe(1);
      expect(await noticesOf(user)).toHaveLength(1);
    });

    it('E52 a Redis that lost its data forgets the hour, never the lock', async () => {
      const user = await userAtWork();
      await failFrom(user.email, [IP1, IP1, IP1, IP1, IP1]);
      const lockedUntil = (await counterOf(user.email, IP1))?.lockedUntil;
      await app.redis.del(keyOf(user.email));

      const again = await enter(user.email, IP1);

      expect(again).toMatchObject(locked(false));
      const { retryAfterSeconds } = loginLockErrorSchema.parse(again.reply.body);
      const secondsLeft = ((lockedUntil?.getTime() ?? 0) - Date.now()) / 1000;
      expect(Math.abs(retryAfterSeconds - secondsLeft)).toBeLessThan(5);
      expect((await counterOf(user.email, IP1))?.lockedUntil).toEqual(lockedUntil);
      expect(await fail(user.email, IP2)).toMatchObject(wrong(false));
    });
  });

  describe('a locked account', () => {
    it('E40 waits like any other, and its owner gets no mail', async () => {
      const user = await userAtWork({ status: UserStatus.LOCKED });

      const tries = await failFrom(user.email, [IP1, IP1, IP1, IP2, IP2]);
      const right = await enter(user.email, IP1);

      expect(tries.at(-1)).toMatchObject(wrong(true));
      expect(right).toMatchObject({
        status: 403,
        code: EApiErrorCode.AccountLocked,
        isHeldBack: true,
      });
      expect(await countNotices()).toBe(0);
      expect(await app.prisma.session.count()).toBe(0);
    });

    it('E45 of someone who resigned: the same', async () => {
      const user = await userAtWork({ status: UserStatus.LOCKED });
      await createEmployee(app, user.id, user.defaultCompanyId ?? '', EmployeeStatus.RESIGNED);

      const tries = await failFrom(user.email, [IP1, IP2, IP1, IP2, IP1, IP2]);
      const right = await enter(user.email, IP1);

      expect(tries.slice(4)).toMatchObject([wrong(true), wrong(true)]);
      expect(right).toMatchObject({
        status: 403,
        code: EApiErrorCode.AccountLockedResigned,
        isHeldBack: true,
      });
      expect(await countNotices()).toBe(0);
    });
  });

  describe('the password asked for again while signed in (QT-05 e)', () => {
    it('E48 a wrong one neither waits nor counts, on an email at the limit', async () => {
      const admin = await registerAdmin(app);
      const target = await colleagueOf(admin);
      await seedFailures(admin.user.email, [IP1, IP1, IP1, IP2, IP2]);
      holdBack.mockClear();

      const reply = await reissue(admin, target.id, WRONG);

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.PasswordConfirmationWrong);
      expect(holdBack).not.toHaveBeenCalled();
      expect(await failuresOf(admin.user.email)).toBe(5);
      expect(await countNotices()).toBe(0);
    });

    it('E49 nor does a wrong current password when changing it', async () => {
      const user = await userAtWork();
      const { accessToken } = tokenPairSchema.parse((await enter(user.email)).reply.data);
      await seedFailures(user.email, [IP1, IP1, IP1, IP2, IP2]);
      holdBack.mockClear();

      const reply = await app.api.post('/auth/change-password', {
        token: accessToken,
        body: { currentPassword: WRONG, newPassword: 'New-passw0rd' },
        ip: IP1,
      });

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.CurrentPasswordWrong);
      expect(holdBack).not.toHaveBeenCalled();
      expect(await failuresOf(user.email)).toBe(5);
      expect(await countNotices()).toBe(0);
    });

    it('E50 four at login and one there are not five', async () => {
      const admin = await registerAdmin(app);
      const target = await colleagueOf(admin);
      await failFrom(admin.user.email, [IP1, IP1, IP1, IP1]);
      const signedIn = await enter(admin.user.email, IP1);
      expect(signedIn).toMatchObject(SUCCESS);
      const { accessToken } = tokenPairSchema.parse(signedIn.reply.data);

      const refused = await reissue({ ...admin, accessToken }, target.id, WRONG);
      expect(refused.code).toBe(EApiErrorCode.PasswordConfirmationWrong);
      await app.api.post('/auth/logout', { token: accessToken });

      expect(await enter(admin.user.email, IP1)).toMatchObject(SUCCESS);
      expect(await countNotices()).toBe(0);
    });

    it('E51 five there still lock the pair and mail the owner, and leave the hour alone', async () => {
      const admin = await registerAdmin(app);
      const target = await colleagueOf(admin);
      const owner = await app.prisma.user.findUniqueOrThrow({ where: { id: admin.user.id } });

      for (let count = 0; count < 5; count += 1) {
        await reissue(admin, target.id, WRONG, IP1);
      }

      expect((await counterOf(owner.email, IP1))?.lockedUntil).not.toBeNull();
      expect(await noticesOf(owner)).toMatchObject([{ kind: TEMP_LOCK }]);
      expect(await fail(owner.email, IP2)).toMatchObject(wrong(false));
    });
  });

  describe('what never gets as far as the count', () => {
    it('R24 a blank password is refused at once and changes nothing', async () => {
      const user = await userAtWork();
      await seedFailures(user.email, [IP1, IP1, IP1, IP2, IP2]);

      const reply = await signIn(app, user.email, { password: '', ip: IP1 });

      expect(reply.status).toBe(400);
      expect(holdBack).not.toHaveBeenCalled();
      expect(await app.prisma.loginAttempt.count()).toBe(0);
      expect(await enter(user.email, IP1)).toMatchObject(SUCCESS_LATE);
    });

    it('R26 a request over the rate limit is refused at once, without an attempt', async () => {
      const user = await userAtWork();
      await seedFailures(user.email, [IP1, IP1, IP1, IP2, IP2]);
      // An address of its own: the count of requests outlives the test in Redis.
      const ip = `2001:db8::${randomUUID().slice(0, 4)}:${randomUUID().slice(0, 4)}`;
      const unlimited = process.env.AUTH_THROTTLE_LIMIT;
      process.env.AUTH_THROTTLE_LIMIT = '1';
      try {
        expect(await enter(user.email, ip)).toMatchObject(SUCCESS_LATE);
        holdBack.mockClear();

        const refused = await signIn(app, user.email, { ip });

        expect(refused.status).toBe(429);
        expect(refused.code).toBe(EApiErrorCode.RateLimited);
      } finally {
        process.env.AUTH_THROTTLE_LIMIT = unlimited;
      }
      expect(holdBack).not.toHaveBeenCalled();
      expect(await attemptsOf(user.email)).toHaveLength(1);
    });
  });

  it('R25 answers the same while the mail server refuses, and sends the one notice again', async () => {
    const user = await userAtWork();
    app.refusedAddresses.add(user.email);

    const tries = await failFrom(user.email, [IP1, IP1, IP2, IP2, IP1, IP2]);

    expect(tries.slice(4)).toMatchObject([wrong(true), wrong(true)]);
    expect(await noticesOf(user)).toMatchObject([{ kind: REPEATED, status: OutboxStatus.FAILED }]);
    app.refusedAddresses.clear();
    await waitFor(async () => (await noticesOf(user))[0]?.status === OutboxStatus.SENT);
    expect(await noticesOf(user)).toHaveLength(1);
    expect(app.outbox).toHaveLength(1);
  });

  // The other half of these, a Redis that stays silent, is in login-failure-window.service.spec.ts.
  // Only the command of this count fails here: stopping Redis would stop the rate limit first.
  describe('when Redis fails', () => {
    const REDIS_ERROR = new Error('MISCONF Redis is configured to save RDB snapshots');

    it('R27 a failure that cannot be counted is a system error, account or not', async () => {
      const user = await userAtWork();
      const emails = [user.email, uniqueEmail()];
      const answers: unknown[] = [];
      for (const email of emails) {
        await seedFailures(email, [IP2, IP2, IP2, IP2]);
        const run: typeof app.redis.eval = app.redis.eval.bind(app.redis);
        const command = jest
          .spyOn(app.redis, 'eval')
          .mockImplementationOnce(run)
          .mockRejectedValueOnce(REDIS_ERROR);

        const reply = await signIn(app, email, { password: WRONG, ip: IP1 });

        expect(command).toHaveBeenCalledTimes(2);
        command.mockRestore();
        answers.push({ status: reply.status, body: bodyOf(reply) });
        expect(await attemptsOf(email)).toMatchObject([{ result: LoginResult.FAILED }]);
        expect(await counterOf(email, IP1)).toMatchObject({ attempts: 1 });
      }

      expect(answers[0]).toMatchObject({ status: 500, body: { code: EApiErrorCode.Internal } });
      expect(answers[1]).toEqual(answers[0]);
      expect(JSON.stringify(answers)).not.toContain('MISCONF');
      expect(await countNotices()).toBe(0);
    });

    it('R28 a count that cannot be read leaves nothing behind, no session either', async () => {
      const user = await userAtWork();
      jest.spyOn(app.redis, 'eval').mockRejectedValueOnce(REDIS_ERROR);

      const reply = await signIn(app, user.email, { ip: IP1 });

      expect(reply.status).toBe(500);
      expect(reply.code).toBe(EApiErrorCode.Internal);
      expect(await app.prisma.session.count()).toBe(0);
      expect(await app.prisma.loginAttempt.count()).toBe(0);
      expect(await counterOf(user.email, IP1)).toBeNull();
    });

    it('R30 a change that cannot clear the count is saved all the same', async () => {
      const admin = await registerAdmin(app);
      const target = await colleagueOf(admin);
      await seedFailures(target.email, [IP1, IP1, IP1, IP2, IP2]);
      jest.spyOn(app.redis, 'del').mockRejectedValueOnce(REDIS_ERROR);

      const reply = await reissue(admin, target.id, PASSWORD);

      expect(reply.status).toBe(200);
      const mail = app.outbox.find(({ to }) => to === target.email);
      const password = /Mật khẩu tạm của bạn là (\S+),/.exec(mail?.text ?? '')?.[1] ?? '';
      expect(await attempt(target.email, password, IP1)).toMatchObject(SUCCESS_LATE);
    });
  });

  // Each of these removes the counts of the pairs in its transaction and those of the hour after
  // it, by a call of its own: a case per caller, so that none can lose it unnoticed.
  describe('the changes that forget the failures of an email (QT-05 h)', () => {
    const FIVE = [IP1, IP1, IP1, IP2, IP2];

    it('E36 a new temporary password', async () => {
      const admin = await registerAdmin(app);
      const target = await colleagueOf(admin);
      await failFrom(target.email, FIVE);

      expect((await reissue(admin, target.id, PASSWORD)).status).toBe(200);

      expect(await failuresOf(target.email)).toBe(0);
      expect(await fail(target.email, IP1)).toMatchObject(wrong(false));
    });

    it('E37 removing a temporary lock', async () => {
      const admin = await registerAdmin(app);
      const target = await colleagueOf(admin);
      const session = { token: admin.accessToken, companyId: admin.user.activeCompany?.id };
      const path = `/users/${target.id}/temporary-lock`;
      await seedFailures(target.email, FIVE);

      // Refused, as nothing is locked yet: the hour stays as it was.
      expect((await app.api.delete(path, session)).status).toBe(409);
      expect(await failuresOf(target.email)).toBe(5);

      await failFrom(target.email, [IP1, IP1, IP1, IP1, IP1]);
      expect((await app.api.delete(path, session)).status).toBe(204);

      expect(await failuresOf(target.email)).toBe(0);
      expect(await enter(target.email, IP1)).toMatchObject(SUCCESS);
    });

    it('a new account', async () => {
      const admin = await registerAdmin(app);
      const email = uniqueEmail();
      await failFrom(email, FIVE);

      const reply = await app.api.post('/users', {
        token: admin.accessToken,
        companyId: admin.user.activeCompany?.id,
        body: { email, name: 'New User', phone: null },
      });

      expect(reply.status).toBe(201);
      expect(await failuresOf(email)).toBe(0);
    });

    describe('in the group of the initial setup', () => {
      const setUp = async () => {
        const { people } = await setUpGroup(app);
        const { administrator, qcHead, directorMindra } = people;
        const admin = await openSession(app, administrator.email, { ip: IP3 });
        return { administrator, qcHead, directorMindra, admin };
      };

      it('E54 locking the account, and unlocking it', async () => {
        const { admin, qcHead } = await setUp();
        await seedFailures(qcHead.email, FIVE);

        const lock = await app.api.post(`/users/${qcHead.id}/lock`, admin);
        expect(lock.status).toBe(200);
        // The answer stays what it was: the email that was cleared is no part of it.
        expect(Object.keys(lock.data as object).sort()).toEqual(['endedSessionCount', 'standings']);

        expect(await failuresOf(qcHead.email)).toBe(0);
        expect(await enter(qcHead.email, IP1)).toMatchObject({
          code: EApiErrorCode.AccountLocked,
          isHeldBack: false,
        });

        await seedFailures(qcHead.email, FIVE);
        const unlock = await app.api.post(`/users/${qcHead.id}/unlock`, {
          ...admin,
          confirmPassword: PASSWORD,
        });
        expect(unlock.status).toBe(200);
        expect(await failuresOf(qcHead.email)).toBe(0);
      });

      it('the emergency lock', async () => {
        const { administrator, directorMindra } = await setUp();
        const director = await openSession(app, directorMindra.email, { ip: IP3 });
        await seedFailures(administrator.email, FIVE);

        const reply = await app.api.post(`/users/${administrator.id}/emergency-lock`, {
          ...director,
          confirmPassword: PASSWORD,
        });

        expect(reply.status).toBe(200);
        expect(await failuresOf(administrator.email)).toBe(0);
      });

      it('a change of email, for the old address and the new one; not a change of name', async () => {
        const { admin, qcHead } = await setUp();
        const newEmail = uniqueEmail();
        await seedFailures(qcHead.email, FIVE);
        await seedFailures(newEmail, FIVE);
        const save = async (changes: object): Promise<number> => {
          const page = await app.api.get(`/users/${qcHead.id}`, { token: admin.token });
          const { email, name, phone, defaultCompanyId, updatedAt } = userDetailSchema.parse(
            page.data,
          );
          const reply = await app.api.patch(`/users/${qcHead.id}`, {
            ...admin,
            body: { email, name, phone, defaultCompanyId, updatedAt, ...changes },
            confirmPassword: PASSWORD,
          });
          return reply.status;
        };

        expect(await save({ name: 'Another Name' })).toBe(200);
        expect(await failuresOf(qcHead.email)).toBe(5);

        expect(await save({ email: newEmail })).toBe(200);
        expect(await failuresOf(qcHead.email)).toBe(0);
        expect(await failuresOf(newEmail)).toBe(0);
      });

      it('the command that sends the first temporary password again', async () => {
        const { people } = await setUpGroup(app);
        const { email } = people.administrator;
        await seedFailures(email, FIVE);

        await app.get(InitialSetupService).resendTemporaryPassword({ email, runBy: 'Kỹ sư trực' });

        expect(await failuresOf(email)).toBe(0);
      });
    });
  });
});
