import { createHash } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EAuditSource,
  ECompanyStatus,
  ELoginMethod,
  ELoginNotice,
} from '@finny/shared';
import {
  CompanyRole,
  EmployeeStatus,
  LoginFailureReason,
  LoginResult,
  SessionEndReason,
  User,
  UserStatus,
} from '@prisma/client';
import {
  findBrokenAuditLine,
  IAuditLine,
  IJsonObject,
} from '../src/modules/audit-log/audit-log.rules';
import {
  createCompany,
  createEmployee,
  createUser,
  grantRole,
  ISignInOptions,
  PASSWORD,
  registerAdmin,
  signIn,
  uniqueEmail,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { breakAuditLog, repairAuditLog } from './support/audit-log';
import { resetDatabase } from './support/database';
import {
  loginLockErrorSchema,
  loginResultSchema,
  sessionUserSchema,
  tokenPairSchema,
} from './support/schemas';

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const LOCK_MINUTES = Number(process.env.LOGIN_LOCK_MINUTES);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const WRONG = 'Wrong-passw0rd';
const IP1 = '203.0.113.10';
const IP2 = '203.0.113.20';
/** What a login attempt keeps of an email that is not one (FIN-01 QT-06 b). */
const INVALID_EMAIL = 'không hợp lệ';

const ago = (ms: number): Date => new Date(Date.now() - ms);
const emailHashOf = (email: string): string => createHash('sha256').update(email).digest('hex');

describe('FIN-01 UC 4.1: signing in and out', () => {
  let app: ITestApp;

  const login = (email: string, options: ISignInOptions = {}): Promise<IReply> =>
    signIn(app, email, { ip: IP1, ...options });
  const me = (token: string): Promise<IReply> => app.api.get('/auth/me', { token });
  const refresh = (refreshToken: string): Promise<IReply> =>
    app.api.post('/auth/refresh', { body: { refreshToken } });
  const failWith = async (email: string, times: number, ip = IP1): Promise<IReply[]> => {
    const replies: IReply[] = [];
    for (let attempt = 0; attempt < times; attempt += 1) {
      replies.push(await login(email, { password: WRONG, ip }));
    }
    return replies;
  };
  const attemptsOf = (email: string) =>
    app.prisma.loginAttempt.findMany({
      where: { emailInput: email },
      orderBy: { attemptedAt: 'asc' },
    });
  const counterOf = (email: string, ip = IP1) =>
    app.prisma.loginFailureCounter.findUnique({
      where: { emailHash_ip: { emailHash: emailHashOf(email), ip } },
    });
  const sessionsOf = (userId: string) =>
    app.prisma.session.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  const auditLines = (action: string) =>
    app.prisma.auditLog.findMany({ where: { action }, orderBy: { seq: 'asc' } });
  /** A user who holds a role at an active company that is also their default one. */
  const userAtWork = async (data: Parameters<typeof createUser>[1] = {}): Promise<User> => {
    const company = await createCompany(app);
    const user = await createUser(app, { defaultCompanyId: company.id, ...data });
    await grantRole(app, user.id, company.id);
    return user;
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(() => resetDatabase(app.prisma));

  afterAll(() => app.close());

  describe('main flow', () => {
    it('H01 opens a session in the default company and records the login', async () => {
      const user = await userAtWork();

      const reply = await login(user.email);

      expect(reply.status).toBe(200);
      const result = loginResultSchema.parse(reply.data);
      expect(result.user.activeCompany?.id).toBe(user.defaultCompanyId);
      expect(result.user.mustChangePassword).toBe(false);
      expect(result.notice).toBeNull();

      const [session] = await sessionsOf(user.id);
      expect(session).toMatchObject({ activeCompanyId: user.defaultCompanyId, endedAt: null });
      expect(session?.ip).toBe(IP1);
      const timeLeft = (session?.expiresAt.getTime() ?? 0) - Date.now();
      expect(timeLeft).toBeGreaterThan(12 * HOUR - MINUTE);
      expect(timeLeft).toBeLessThanOrEqual(12 * HOUR);

      const stored = await app.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(stored.lastLoginAt).not.toBeNull();
      expect(await attemptsOf(user.email)).toMatchObject([
        {
          userId: user.id,
          method: ELoginMethod.Password,
          result: LoginResult.SUCCESS,
          failureReason: null,
          ip: IP1,
        },
      ]);
      expect(await auditLines(EAuditAction.Login)).toMatchObject([
        {
          actorId: user.id,
          // "Tài khoản người dùng" (FIN-21, table 4.1 row 6), no longer the session.
          objectType: EAuditObjectType.User,
          companyId: null,
          module: null,
          objectId: null,
          before: null,
          after: null,
          ip: IP1,
        },
      ]);
    });

    it('H02 reads the email without its case and outer spaces', async () => {
      const user = await userAtWork({ email: 'qc.h02@mindra.vn' });

      const reply = await login('  QC.H02@Mindra.vn ');

      expect(reply.status).toBe(200);
      expect(await attemptsOf('qc.h02@mindra.vn')).toMatchObject([
        { userId: user.id, result: LoginResult.SUCCESS },
      ]);
    });

    it('H14 gives the audit line a trace id made by the server, not the one the caller sent', async () => {
      const user = await userAtWork();

      await login(user.email, { headers: { 'x-request-id': 'abc' } });

      const [line] = await auditLines(EAuditAction.Login);
      expect(line?.traceId).toMatch(/^[0-9a-f-]{36}$/);
      expect(line?.traceId).not.toBe('abc');
    });
  });

  describe('logout', () => {
    it('H03 ends the session in place and leaves the other devices signed in', async () => {
      const user = await userAtWork();
      const phone = tokenPairSchema.parse((await login(user.email)).data);
      const laptop = tokenPairSchema.parse((await login(user.email)).data);

      const reply = await app.api.post('/auth/logout', { token: phone.accessToken });

      expect(reply.status).toBe(204);
      expect((await me(phone.accessToken)).status).toBe(401);
      expect((await refresh(phone.refreshToken)).status).toBe(401);
      expect((await me(laptop.accessToken)).status).toBe(200);
      const [first, second] = await sessionsOf(user.id);
      expect(first).toMatchObject({ endReason: SessionEndReason.LOGOUT, endedById: user.id });
      expect(first?.endedAt).not.toBeNull();
      expect(second).toMatchObject({ endReason: null, endedAt: null });
    });

    describe('the line "Đăng xuất" (FIN-21, row 24 of the logged actions)', () => {
      const AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0';
      const signedIn = async (user: User) => tokenPairSchema.parse((await login(user.email)).data);
      const logout = (token: string, options: { headers?: Record<string, string> } = {}) =>
        app.api.post('/auth/logout', { token, ip: IP2, ...options });
      const logouts = () => auditLines(EAuditAction.Logout);
      const lastSeq = async (): Promise<number> =>
        (await app.prisma.auditLog.findFirst({ orderBy: { seq: 'desc' }, select: { seq: true } }))
          ?.seq ?? 0;

      afterEach(() => repairAuditLog(app));

      it('H01 writes one shared line about no record, by the user who pressed it', async () => {
        const user = await userAtWork();
        const { accessToken } = await signedIn(user);
        const before = await lastSeq();

        const reply = await logout(accessToken, { headers: { 'user-agent': AGENT } });

        expect(reply.status).toBe(204);
        const lines = await logouts();
        expect(lines).toMatchObject([
          {
            seq: before + 1,
            actorId: user.id,
            objectType: EAuditObjectType.User,
            companyId: null,
            relatedCompanyIds: [],
            module: null,
            objectId: null,
            before: null,
            after: null,
            ip: IP2,
            userAgent: AGENT,
            runBy: null,
            source: EAuditSource.User,
          },
        ]);
        expect(lines[0]?.traceId).toMatch(/^[0-9a-f-]{36}$/);
        expect(lines[0]?.hash).toMatch(/^[0-9a-f]{64}$/);
      });

      it('E06 writes one line for two logouts of the same session sent together', async () => {
        const { accessToken } = await signedIn(await userAtWork());

        const replies = await Promise.all([logout(accessToken), logout(accessToken)]);

        // The slower one finds the session already ended, or is no longer let in.
        expect(replies.map(({ status }) => status).sort()).toContain(204);
        expect(replies.every(({ status }) => status === 204 || status === 401)).toBe(true);
        expect(await logouts()).toHaveLength(1);
      });

      it('E07 writes no such line when the session ends another way', async () => {
        const user = await userAtWork();
        const first = await signedIn(user);
        const second = await signedIn(user);

        // Ended from the profile on another device, and run out.
        await app.prisma.session.updateMany({
          where: { userId: user.id, endedAt: null },
          data: { expiresAt: ago(MINUTE) },
        });

        expect((await me(first.accessToken)).status).toBe(401);
        expect((await logout(second.accessToken)).status).toBe(401);
        expect(await logouts()).toHaveLength(0);
      });

      it('E08 logs out a user who works in no company', async () => {
        const user = await createUser(app);
        const { accessToken } = await signedIn(user);

        expect((await logout(accessToken)).status).toBe(204);
        expect(await logouts()).toMatchObject([{ actorId: user.id, companyId: null }]);
      });

      it('E02 logs out a user whose working company has just been stopped', async () => {
        const user = await userAtWork();
        const { accessToken } = await signedIn(user);
        await app.prisma.company.update({
          where: { id: user.defaultCompanyId ?? '' },
          data: { status: ECompanyStatus.Inactive },
        });

        expect((await logout(accessToken)).status).toBe(204);
        expect(await logouts()).toMatchObject([{ actorId: user.id, companyId: null }]);
      });

      it('E03 logs out whatever working company the request names', async () => {
        const user = await userAtWork();
        const { accessToken } = await signedIn(user);
        const other = await createCompany(app);

        const reply = await app.api.post('/auth/logout', {
          token: accessToken,
          companyId: other.id,
        });

        expect(reply.status).toBe(204);
        expect(await logouts()).toMatchObject([{ actorId: user.id, companyId: null }]);
      });

      it('E05 names no company for someone who holds roles at two', async () => {
        const user = await userAtWork();
        const second = await createCompany(app);
        await grantRole(app, user.id, second.id, CompanyRole.MANAGER);
        const { accessToken } = await signedIn(user);

        expect((await logout(accessToken)).status).toBe(204);
        expect(await logouts()).toMatchObject([
          { actorId: user.id, companyId: null, relatedCompanyIds: [] },
        ]);
      });

      it('R04 writes no such line for a user who was locked meanwhile', async () => {
        const user = await userAtWork();
        const { accessToken } = await signedIn(user);
        await app.prisma.user.update({
          where: { id: user.id },
          data: { status: UserStatus.LOCKED },
        });
        await app.prisma.session.updateMany({
          where: { userId: user.id },
          data: { endedAt: new Date(), expiresAt: new Date() },
        });

        expect((await logout(accessToken)).status).toBe(401);
        expect(await logouts()).toHaveLength(0);
      });

      it('E13 keeps a long browser name whole and an absent one empty', async () => {
        const long = await signedIn(await userAtWork());
        const none = await signedIn(await userAtWork());
        const agent = `Chrome/${'1'.repeat(1_993)}`;

        await logout(long.accessToken, { headers: { 'user-agent': agent } });
        await logout(none.accessToken, { headers: { 'user-agent': '' } });

        const lines = await logouts();
        expect(lines[0]?.userAgent).toBe(agent);
        expect(lines[1]?.userAgent ?? '').toBe('');
      });

      it('E09 numbers twenty logouts sent together without a gap', async () => {
        const tokens: string[] = [];
        for (let index = 0; index < 20; index += 1) {
          tokens.push((await signedIn(await userAtWork())).accessToken);
        }
        const before = await lastSeq();

        const replies = await Promise.all(tokens.map((token) => logout(token)));

        expect(replies.map(({ status }) => status)).toEqual(Array.from({ length: 20 }, () => 204));
        const lines = await logouts();
        expect(lines.map(({ seq }) => seq)).toEqual(
          Array.from({ length: 20 }, (_, index) => before + 1 + index),
        );
        expect(new Set(lines.map(({ actorId }) => actorId)).size).toBe(20);
        // The whole chain still holds: no line was numbered or hashed out of turn.
        const all = await app.prisma.auditLog.findMany({ orderBy: { seq: 'asc' } });
        const chain: IAuditLine[] = all.map((line) => ({
          ...line,
          action: line.action as EAuditAction,
          objectType: line.objectType as EAuditObjectType,
          before: line.before as IJsonObject | null,
          after: line.after as IJsonObject | null,
        }));
        expect(findBrokenAuditLine(chain, '')).toBeNull();
      });

      it('E04 logs out a user whose roles changed while the session stayed open', async () => {
        const user = await userAtWork();
        const { accessToken } = await signedIn(user);
        const second = await createCompany(app);
        await grantRole(app, user.id, second.id, CompanyRole.MANAGER);

        expect((await logout(accessToken)).status).toBe(204);
        expect(await logouts()).toMatchObject([{ actorId: user.id, companyId: null }]);
      });

      it('R01 leaves the session open when the line cannot be written', async () => {
        const { accessToken } = await signedIn(await userAtWork());
        await breakAuditLog(app);

        const reply = await logout(accessToken);

        expect(reply.status).toBe(500);
        expect(reply.code).toBe(EApiErrorCode.AuditLogWriteFailed);
        await repairAuditLog(app);
        expect((await me(accessToken)).status).toBe(200);
        expect(await logouts()).toHaveLength(0);
      });

      it('R03 answers 401 and writes nothing without a session, or with one already ended', async () => {
        const { accessToken } = await signedIn(await userAtWork());
        await logout(accessToken);
        const rejections = () => auditLines(EAuditAction.Rejected);

        expect((await app.api.post('/auth/logout')).status).toBe(401);
        expect((await logout(accessToken)).status).toBe(401);

        expect(await logouts()).toHaveLength(1);
        expect(await rejections()).toHaveLength(0);
      });

      it('R05 ends only the own session, whatever session or user the body names', async () => {
        const user = await userAtWork();
        const other = await userAtWork();
        const mine = await signedIn(user);
        const theirs = await signedIn(other);
        const [theirSession] = await sessionsOf(other.id);

        const reply = await app.api.post('/auth/logout', {
          token: mine.accessToken,
          body: { sessionId: theirSession?.id, userId: other.id },
        });

        expect(reply.status).toBe(204);
        expect((await me(theirs.accessToken)).status).toBe(200);
        expect(await logouts()).toMatchObject([{ actorId: user.id }]);
      });
    });
  });

  describe('the lines of the log (FIN-21 UC 4.1, "Luôn đúng")', () => {
    it.each([
      ['ADMIN', CompanyRole.COMPANY_ADMIN],
      ['USER', CompanyRole.CHIEF_ACCOUNTANT],
      ['USER', CompanyRole.CEO],
    ] as const)(
      'R19 R20 has no route that changes or removes a line, for %s holding %s',
      async (role, companyRole) => {
        const user = await userAtWork({ role });
        await grantRole(app, user.id, user.defaultCompanyId ?? '', companyRole);
        const { accessToken: token } = tokenPairSchema.parse((await login(user.email)).data);
        const [line] = await auditLines(EAuditAction.Login);
        const path = `/audit-logs/${line?.seq ?? 0}`;

        const replies = await Promise.all([
          app.api.put(path, { token, body: { action: EAuditAction.Delete } }),
          app.api.patch(path, { token, body: { actorId: null } }),
          app.api.delete(path, { token }),
          app.api.delete('/audit-logs', { token }),
        ]);

        expect(replies.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
        expect(await auditLines(EAuditAction.Login)).toMatchObject([
          { seq: line?.seq, hash: line?.hash, actorId: user.id },
        ]);
      },
    );
  });

  describe('the company a login opens in', () => {
    it('H05 falls back to another company when the default one is inactive', async () => {
      const mindra = await createCompany(app, { name: 'Mindra', status: ECompanyStatus.Inactive });
      const hoanLong = await createCompany(app, { name: 'Hoàn Long' });
      const user = await createUser(app, { defaultCompanyId: mindra.id });
      await grantRole(app, user.id, mindra.id);
      await grantRole(app, user.id, hoanLong.id);

      const result = loginResultSchema.parse((await login(user.email)).data);

      expect(result.user.activeCompany).toEqual(hoanLong);
      expect(result.notice).toEqual({
        code: ELoginNotice.DefaultCompanyInactive,
        defaultCompanyName: 'Mindra',
      });
    });

    it('H06 falls back when the user no longer holds a role at the default company', async () => {
      const mindra = await createCompany(app, { name: 'Mindra' });
      const hoanLong = await createCompany(app, { name: 'Hoàn Long' });
      const user = await createUser(app, { defaultCompanyId: mindra.id });
      await grantRole(app, user.id, hoanLong.id);

      const result = loginResultSchema.parse((await login(user.email)).data);

      expect(result.user.activeCompany).toEqual(hoanLong);
      expect(result.notice).toEqual({
        code: ELoginNotice.NoRoleAtDefaultCompany,
        defaultCompanyName: 'Mindra',
      });
    });

    it('H07 opens the first active company by code when no default is set', async () => {
      const later = await createCompany(app, { code: 'ZZZ' });
      const earlier = await createCompany(app, { code: 'AAA' });
      const inactive = await createCompany(app, { code: 'AA0', status: ECompanyStatus.Inactive });
      const user = await createUser(app);
      await grantRole(app, user.id, later.id);
      await grantRole(app, user.id, earlier.id);
      await grantRole(app, user.id, inactive.id);

      const result = loginResultSchema.parse((await login(user.email)).data);

      expect(result.user.activeCompany).toEqual(earlier);
      expect(result.notice).toBeNull();
    });

    it('H15 opens the first inactive company by code, to view only, when no active one is left (5b, v2.39)', async () => {
      const later = await createCompany(app, { code: 'ZZ9', status: ECompanyStatus.Inactive });
      const earlier = await createCompany(app, { code: 'AA9', status: ECompanyStatus.Inactive });
      const user = await createUser(app, { defaultCompanyId: later.id });
      await grantRole(app, user.id, later.id);
      await grantRole(app, user.id, earlier.id);

      const result = loginResultSchema.parse((await login(user.email)).data);

      expect(result.user.activeCompany).toEqual(earlier);
      expect(result.user.activeCompany?.isActive).toBe(false);
      expect(result.notice).toBeNull();
      expect((await sessionsOf(user.id))[0]?.activeCompanyId).toBe(earlier.id);
    });

    it('H16 opens no company for a user without any role (5b, v2.39)', async () => {
      const user = await createUser(app);

      const result = loginResultSchema.parse((await login(user.email)).data);

      expect(result.user.activeCompany).toBeNull();
      expect(result.notice).toEqual({ code: ELoginNotice.NoActiveRole, defaultCompanyName: null });
      expect((await sessionsOf(user.id))[0]?.activeCompanyId).toBeNull();
    });

    it('H10 opens no company for someone whose every employee record has ended', async () => {
      const user = await userAtWork();
      const other = await createCompany(app);
      await createEmployee(app, user.id, user.defaultCompanyId ?? '', EmployeeStatus.RESIGNED);
      await createEmployee(app, user.id, other.id, EmployeeStatus.RESIGNED);

      const result = loginResultSchema.parse((await login(user.email)).data);

      expect(result.user.activeCompany).toBeNull();
      expect(result.notice).toEqual({ code: ELoginNotice.Resigned, defaultCompanyName: null });
    });

    it('H11 does not count someone as resigned without a record, or with one still active', async () => {
      const withoutRecord = await userAtWork();
      const stillWorking = await userAtWork();
      const other = await createCompany(app, { status: ECompanyStatus.Inactive });
      await createEmployee(
        app,
        stillWorking.id,
        stillWorking.defaultCompanyId ?? '',
        EmployeeStatus.RESIGNED,
      );
      await createEmployee(app, stillWorking.id, other.id, EmployeeStatus.ACTIVE);

      const first = loginResultSchema.parse((await login(withoutRecord.email)).data);
      const second = loginResultSchema.parse((await login(stillWorking.email)).data);

      expect(first.user.activeCompany?.id).toBe(withoutRecord.defaultCompanyId);
      expect(second.user.activeCompany?.id).toBe(stillWorking.defaultCompanyId);
    });
  });

  describe('a temporary password', () => {
    it('H08 signs in but opens nothing except the own profile and logout', async () => {
      // An administrator, so that the role is not what refuses the request below.
      const user = await userAtWork({
        role: 'ADMIN',
        mustChangePassword: true,
        tempPasswordUntil: new Date(Date.now() + HOUR),
      });

      const reply = await login(user.email);

      const result = loginResultSchema.parse(reply.data);
      expect(result.user.mustChangePassword).toBe(true);
      expect(await auditLines(EAuditAction.Login)).toHaveLength(1);
      const refused = await app.api.get('/users', { token: result.accessToken });
      expect(refused.status).toBe(403);
      expect(refused.code).toBe(EApiErrorCode.PasswordChangeRequired);
      const profile = await me(result.accessToken);
      expect(sessionUserSchema.parse(profile.data).mustChangePassword).toBe(true);
      expect((await app.api.post('/auth/logout', { token: result.accessToken })).status).toBe(204);
    });

    it('R10 R11 refuses one past its time, with its own answer for an administrator', async () => {
      const expired = { mustChangePassword: true, tempPasswordUntil: ago(MINUTE) };
      const user = await userAtWork(expired);
      const administrator = await userAtWork(expired);
      await grantRole(
        app,
        administrator.id,
        administrator.defaultCompanyId ?? '',
        CompanyRole.COMPANY_ADMIN,
      );

      const reply = await login(user.email);
      const forAdministrator = await login(administrator.email);

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.TemporaryPasswordExpired);
      expect(forAdministrator.code).toBe(EApiErrorCode.TemporaryPasswordExpiredAdministrator);
      expect(await attemptsOf(user.email)).toMatchObject([
        {
          result: LoginResult.FAILED,
          failureReason: LoginFailureReason.TEMP_PASSWORD_EXPIRED,
        },
      ]);
      expect(await sessionsOf(user.id)).toHaveLength(0);
      // The password was right: this is not a wrong try.
      expect((await counterOf(user.email))?.attempts ?? 0).toBe(0);
    });
  });

  describe('refused logins', () => {
    it('R01 answers a blank field as invalid input, without an attempt or a count', async () => {
      const user = await userAtWork();

      const blankPassword = await login(user.email, { password: '' });
      const blankEmail = await login('   ');

      expect(blankPassword.status).toBe(400);
      expect(blankEmail.status).toBe(400);
      expect(await app.prisma.loginAttempt.count()).toBe(0);
      expect(await app.prisma.loginFailureCounter.count()).toBe(0);
    });

    it('R02 E11 answers a malformed or overlong email like a wrong password and records "không hợp lệ"', async () => {
      const tooLong = `${'a'.repeat(243)}@example.com`;
      expect(tooLong).toHaveLength(255);

      const malformed = await login('abc');
      const overlong = await login(tooLong);

      for (const reply of [malformed, overlong]) {
        expect(reply.status).toBe(401);
        expect(reply.code).toBe(EApiErrorCode.InvalidCredentials);
      }
      expect(await attemptsOf(INVALID_EMAIL)).toMatchObject([
        { userId: null, failureReason: LoginFailureReason.INVALID_EMAIL },
        { userId: null, failureReason: LoginFailureReason.INVALID_EMAIL },
      ]);
    });

    it('R03 R04 answers an unknown email and a wrong password the same way', async () => {
      const user = await userAtWork();
      const unknown = uniqueEmail();

      const forUnknown = await login(unknown, { password: WRONG });
      const forWrong = await login(user.email, { password: WRONG });

      const shape = ({ status, code, body }: IReply) => ({
        status,
        code,
        message: (body as { message?: string }).message,
      });
      expect(shape(forUnknown)).toEqual(shape(forWrong));
      expect(forUnknown.status).toBe(401);
      expect(forUnknown.code).toBe(EApiErrorCode.InvalidCredentials);
      expect(await attemptsOf(unknown)).toMatchObject([
        {
          userId: null,
          result: LoginResult.FAILED,
          failureReason: LoginFailureReason.UNKNOWN_EMAIL,
        },
      ]);
      expect(await attemptsOf(user.email)).toMatchObject([
        {
          userId: user.id,
          result: LoginResult.FAILED,
          failureReason: LoginFailureReason.WRONG_PASSWORD,
        },
      ]);
      expect((await counterOf(unknown))?.attempts).toBe(1);
      expect((await counterOf(user.email))?.attempts).toBe(1);
      expect(await app.prisma.session.count()).toBe(0);
    });

    it('R07 R08 R09 refuses a locked account only once the password is right', async () => {
      const user = await userAtWork({ status: UserStatus.LOCKED });
      const administrator = await userAtWork({ status: UserStatus.LOCKED });
      await grantRole(
        app,
        administrator.id,
        administrator.defaultCompanyId ?? '',
        CompanyRole.COMPANY_ADMIN,
      );

      const withWrongPassword = await login(user.email, { password: WRONG });
      const reply = await login(user.email);
      const forAdministrator = await login(administrator.email);

      expect(withWrongPassword.code).toBe(EApiErrorCode.InvalidCredentials);
      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.AccountLocked);
      expect(forAdministrator.code).toBe(EApiErrorCode.AccountLockedAdministrator);
      expect(await attemptsOf(user.email)).toMatchObject([
        { failureReason: LoginFailureReason.WRONG_PASSWORD },
        { failureReason: LoginFailureReason.ACCOUNT_LOCKED },
      ]);
      expect(await app.prisma.session.count()).toBe(0);
      // Only the wrong password counts.
      expect((await counterOf(user.email))?.attempts).toBe(1);
    });

    it('tells someone who resigned everywhere why the account is locked (3d, QT-43.4)', async () => {
      const resigned = await userAtWork({ status: UserStatus.LOCKED });
      const administrator = await userAtWork({ status: UserStatus.LOCKED });
      const other = await createCompany(app);
      for (const user of [resigned, administrator]) {
        const companyId = user.defaultCompanyId ?? '';
        await createEmployee(app, user.id, companyId, EmployeeStatus.RESIGNED);
        await createEmployee(app, user.id, other.id, EmployeeStatus.RESIGNED);
      }
      await grantRole(
        app,
        administrator.id,
        administrator.defaultCompanyId ?? '',
        CompanyRole.COMPANY_ADMIN,
      );

      const withWrongPassword = await login(resigned.email, { password: WRONG });
      const reply = await login(resigned.email);
      const forAdministrator = await login(administrator.email);

      expect(withWrongPassword.code).toBe(EApiErrorCode.InvalidCredentials);
      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.AccountLockedResigned);
      expect(forAdministrator.code).toBe(EApiErrorCode.AccountLockedResigned);
      expect(await attemptsOf(resigned.email)).toMatchObject([
        { failureReason: LoginFailureReason.WRONG_PASSWORD },
        { failureReason: LoginFailureReason.ACCOUNT_LOCKED },
      ]);
      expect(await app.prisma.session.count()).toBe(0);
      // Only the wrong password counts.
      expect((await counterOf(resigned.email))?.attempts).toBe(1);
    });

    it('does not say so to someone locked who still works at one company', async () => {
      const user = await userAtWork({ status: UserStatus.LOCKED });
      const other = await createCompany(app);
      await createEmployee(app, user.id, user.defaultCompanyId ?? '', EmployeeStatus.RESIGNED);
      await createEmployee(app, user.id, other.id, EmployeeStatus.ACTIVE);

      expect((await login(user.email)).code).toBe(EApiErrorCode.AccountLocked);
    });
  });

  it('US-08 E29 records every failed login as made with a password, whatever the reason', async () => {
    const user = await userAtWork();
    const locked = await userAtWork({ status: UserStatus.LOCKED });
    const expired = await userAtWork({ mustChangePassword: true, tempPasswordUntil: ago(MINUTE) });

    await failWith(user.email, MAX_ATTEMPTS + 1);
    await login(uniqueEmail());
    await login('abc');
    await login(locked.email);
    await login(expired.email);

    const attempts = await app.prisma.loginAttempt.findMany();
    expect(new Set(attempts.map(({ failureReason }) => failureReason))).toEqual(
      new Set(Object.values(LoginFailureReason)),
    );
    expect(attempts).toMatchObject(attempts.map(() => ({ method: ELoginMethod.Password })));
  });

  describe('temporary lock of an email and IP address', () => {
    it('R05 locks on the fifth wrong password in a row and says so', async () => {
      const user = await userAtWork();

      const replies = await failWith(user.email, MAX_ATTEMPTS);

      const last = replies.pop();
      expect(replies.map((reply) => reply.code)).toEqual(
        Array.from({ length: MAX_ATTEMPTS - 1 }, () => EApiErrorCode.InvalidCredentials),
      );
      expect(last?.status).toBe(429);
      expect(last?.code).toBe(EApiErrorCode.LoginLockStarted);
      const { retryAfterSeconds, failedAttempts } = loginLockErrorSchema.parse(last?.body);
      // E18 (v2.39): the message of 3b takes the number from the configuration.
      expect(failedAttempts).toBe(MAX_ATTEMPTS);
      expect(retryAfterSeconds).toBeGreaterThan(LOCK_MINUTES * 60 - 5);
      expect(retryAfterSeconds).toBeLessThanOrEqual(LOCK_MINUTES * 60);

      const counter = await counterOf(user.email);
      const [line] = await auditLines(EAuditAction.TempLock);
      expect(line).toMatchObject({
        actorId: null,
        source: EAuditSource.User,
        objectId: user.id,
        ip: IP1,
        // FIN-21, table 4.1 row 5 (v2.51): a temporary lock names no module.
        module: null,
      });
      expect(line?.after).toEqual({
        email: user.email,
        ip: IP1,
        lockedUntil: counter?.lockedUntil?.toISOString(),
      });
      expect(await app.prisma.notificationOutbox.findMany()).toMatchObject([
        { kind: 'TEMP_LOCK', recipientUserIds: [user.id] },
      ]);
    });

    it('R06 refuses the right password while locked, without counting or checking it', async () => {
      const user = await userAtWork();
      await failWith(user.email, MAX_ATTEMPTS);

      const reply = await login(user.email);

      expect(reply.status).toBe(429);
      expect(reply.code).toBe(EApiErrorCode.LoginLocked);
      expect((await counterOf(user.email))?.attempts).toBe(MAX_ATTEMPTS);
      expect((await attemptsOf(user.email)).at(-1)).toMatchObject({
        userId: user.id,
        failureReason: LoginFailureReason.TEMP_LOCKED,
      });
      expect(await app.prisma.session.count()).toBe(0);
    });

    it('H13 lets the pair in again once the lock is over, counting from zero', async () => {
      const user = await userAtWork();
      await failWith(user.email, MAX_ATTEMPTS);
      await app.prisma.loginFailureCounter.updateMany({ data: { lockedUntil: ago(1000) } });

      const wrongAgain = await login(user.email, { password: WRONG });

      expect(wrongAgain.code).toBe(EApiErrorCode.InvalidCredentials);
      expect(await counterOf(user.email)).toMatchObject({ attempts: 1, lockedUntil: null });
      expect((await login(user.email)).status).toBe(200);
      expect(await counterOf(user.email)).toBeNull();
    });

    it('E01 keeps counting however long the wrong passwords are apart', async () => {
      const user = await userAtWork();
      await failWith(user.email, MAX_ATTEMPTS - 1);
      await app.prisma
        .$executeRaw`UPDATE "login_failure_counters" SET "updatedAt" = now() - interval '30 days'`;

      const [fifth] = await failWith(user.email, 1);

      expect(fifth?.code).toBe(EApiErrorCode.LoginLockStarted);
    });

    it('E02 starts again from zero after a right password from the same address', async () => {
      const user = await userAtWork();
      await failWith(user.email, MAX_ATTEMPTS - 1);
      expect((await login(user.email)).status).toBe(200);

      const replies = await failWith(user.email, MAX_ATTEMPTS - 1);

      expect(new Set(replies.map((reply) => reply.code))).toEqual(
        new Set([EApiErrorCode.InvalidCredentials]),
      );
    });

    it('E03 leaves open sessions and other addresses alone', async () => {
      const user = await userAtWork();
      const open = tokenPairSchema.parse((await login(user.email, { ip: IP2 })).data);

      await failWith(user.email, MAX_ATTEMPTS, IP1);

      expect((await me(open.accessToken)).status).toBe(200);
      expect((await login(user.email, { ip: IP2 })).status).toBe(200);
      expect((await login(user.email, { ip: IP1 })).code).toBe(EApiErrorCode.LoginLocked);
    });

    it('E04 locks once when ten wrong passwords arrive together', async () => {
      const user = await userAtWork();

      const replies = await Promise.all(
        Array.from({ length: 10 }, () => login(user.email, { password: WRONG })),
      );

      expect(replies.filter((reply) => reply.code === EApiErrorCode.LoginLockStarted)).toHaveLength(
        1,
      );
      expect(await auditLines(EAuditAction.TempLock)).toHaveLength(1);
      const attempts = await attemptsOf(user.email);
      const withReason = (reason: LoginFailureReason) =>
        attempts.filter((attempt) => attempt.failureReason === reason);
      expect(withReason(LoginFailureReason.WRONG_PASSWORD)).toHaveLength(MAX_ATTEMPTS);
      expect(withReason(LoginFailureReason.TEMP_LOCKED)).toHaveLength(10 - MAX_ATTEMPTS);
    });

    it('E12 turns a count left past the limit without a lock into a real lock that ends', async () => {
      const user = await userAtWork();
      // What a try that died between counting and locking leaves behind.
      await app.prisma.loginFailureCounter.create({
        data: { emailHash: emailHashOf(user.email), ip: IP1, attempts: MAX_ATTEMPTS },
      });

      const reply = await login(user.email);

      expect(reply.status).toBe(429);
      const counter = await counterOf(user.email);
      expect(counter?.lockedUntil).not.toBeNull();
      expect(await auditLines(EAuditAction.TempLock)).toHaveLength(1);
      await app.prisma.loginFailureCounter.updateMany({ data: { lockedUntil: ago(1000) } });
      expect((await login(user.email)).status).toBe(200);
    });

    it('E05 locks an email no account has, the same way, without a notice to anyone', async () => {
      const unknown = uniqueEmail();

      const replies = await failWith(unknown, MAX_ATTEMPTS);

      expect(replies.at(-1)?.code).toBe(EApiErrorCode.LoginLockStarted);
      expect((await login(unknown)).code).toBe(EApiErrorCode.LoginLocked);
      expect(await app.prisma.notificationOutbox.count()).toBe(0);
      expect(await auditLines(EAuditAction.TempLock)).toMatchObject([{ objectId: null }]);
      expect((await attemptsOf(unknown)).every((attempt) => attempt.userId === null)).toBe(true);
    });

    it('E06 queues one notice an hour for an account, however many addresses lock it', async () => {
      const user = await userAtWork();

      await failWith(user.email, MAX_ATTEMPTS, IP1);
      await failWith(user.email, MAX_ATTEMPTS, IP2);

      expect(await auditLines(EAuditAction.TempLock)).toHaveLength(2);
      expect(await app.prisma.notificationOutbox.count()).toBe(1);

      // More than an hour later a new lock is announced again.
      await app.prisma
        .$executeRaw`UPDATE "notification_outbox" SET "createdAt" = now() - interval '61 minutes'`;
      await app.prisma.loginFailureCounter.updateMany({ data: { lockedUntil: ago(1000) } });
      await failWith(user.email, MAX_ATTEMPTS, IP1);
      expect(await app.prisma.notificationOutbox.count()).toBe(2);
    });
  });

  describe('how long a session lasts', () => {
    const openSession = async () => {
      const user = await userAtWork();
      const tokens = tokenPairSchema.parse((await login(user.email)).data);
      const [session] = await sessionsOf(user.id);
      return { user, tokens, sessionId: session?.id ?? '' };
    };
    const moveSession = (
      id: string,
      data: { createdAt?: Date; lastActivityAt?: Date; expiresAt: Date },
    ) => app.prisma.session.update({ where: { id }, data });

    it('H12 stays valid while it is used, up to the twelfth hour', async () => {
      const { tokens, sessionId } = await openSession();
      const createdAt = ago(12 * HOUR - MINUTE);
      await moveSession(sessionId, {
        createdAt,
        lastActivityAt: ago(20 * MINUTE),
        expiresAt: new Date(Date.now() + MINUTE),
      });

      expect((await me(tokens.accessToken)).status).toBe(200);

      const session = await app.prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
      // Using it does not push it past twelve hours from the login.
      expect(session.expiresAt.getTime()).toBe(createdAt.getTime() + 12 * HOUR);
      expect(session.lastActivityAt.getTime()).toBeGreaterThan(Date.now() - MINUTE);
    });

    it.each([
      ['31 minutes', 31 * MINUTE],
      ['eleven hours', 11 * HOUR],
    ])('E108 stays open after %s without a request (issue #126)', async (_how, idle) => {
      const { tokens, sessionId } = await openSession();
      const createdAt = ago(idle + MINUTE);
      await moveSession(sessionId, {
        createdAt,
        lastActivityAt: ago(idle),
        expiresAt: new Date(createdAt.getTime() + 12 * HOUR),
      });

      expect((await refresh(tokens.refreshToken)).status).toBe(200);
      expect((await me(tokens.accessToken)).status).toBe(200);

      const session = await app.prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
      expect(session.expiresAt.getTime()).toBe(createdAt.getTime() + 12 * HOUR);
    });

    it('E08 ends twelve hours after the login even when just used', async () => {
      const { tokens, sessionId } = await openSession();
      await moveSession(sessionId, {
        createdAt: ago(12 * HOUR + MINUTE),
        lastActivityAt: ago(MINUTE),
        expiresAt: ago(MINUTE),
      });

      expect((await me(tokens.accessToken)).status).toBe(401);
    });

    it('E09 is not made longer by exchanging the refresh token', async () => {
      const { tokens, sessionId } = await openSession();
      const createdAt = ago(12 * HOUR - 5 * MINUTE);
      await moveSession(sessionId, { createdAt, expiresAt: new Date(Date.now() + 5 * MINUTE) });

      const pair = tokenPairSchema.parse((await refresh(tokens.refreshToken)).data);
      await me(pair.accessToken);

      const session = await app.prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
      expect(session.expiresAt.getTime()).toBeLessThanOrEqual(createdAt.getTime() + 12 * HOUR);
    });

    it('E10 ends in place when a refresh token that was already exchanged comes back', async () => {
      const { tokens, sessionId } = await openSession();
      const pair = tokenPairSchema.parse((await refresh(tokens.refreshToken)).data);

      const replay = await refresh(tokens.refreshToken);

      expect(replay.code).toBe(EApiErrorCode.InvalidRefreshToken);
      expect((await me(pair.accessToken)).status).toBe(401);
      const session = await app.prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
      expect(session.endReason).toBe(SessionEndReason.REFRESH_REUSED);
      expect(session.endedAt).not.toBeNull();
    });
  });

  describe('a temporary password reissued while a login with the old password is under way', () => {
    it('E13 leaves no open session behind, whichever of the two finishes first', async () => {
      const administrator = await registerAdmin(app);
      const companyId = administrator.user.activeCompany?.id ?? '';
      // Several rounds: one lucky ordering must not be what makes this pass.
      for (let round = 1; round <= 8; round += 1) {
        const user = await createUser(app, { defaultCompanyId: companyId });
        await grantRole(app, user.id, companyId);

        await Promise.all([
          login(user.email),
          app.api.post(`/users/${user.id}/temporary-password`, {
            token: administrator.accessToken,
            companyId,
            confirmPassword: administrator.password,
          }),
        ]);
        // The change itself has to go through, or the race is not run at all.
        const stored = await app.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        expect(stored.passwordHash).not.toBe(user.passwordHash);

        const open = await app.prisma.session.count({ where: { userId: user.id, endedAt: null } });
        expect(open).toBe(0);
      }
    });
  });

  describe('what no longer exists', () => {
    it('R12 has no way to sign up', async () => {
      const body = { email: uniqueEmail(), password: PASSWORD, name: 'Visitor', otp: '123456' };

      expect((await app.api.post('/auth/register', { body })).status).toBe(404);
      expect((await app.api.post('/auth/register/request-otp', { body })).status).toBe(404);
    });

    it('R13 has no way to delete a user', async () => {
      const administrator = await userAtWork({ role: 'ADMIN' });
      const target = await createUser(app);
      const { accessToken } = tokenPairSchema.parse((await login(administrator.email)).data);

      const reply = await app.api.delete(`/users/${target.id}`, { token: accessToken });

      expect(reply.status).toBe(404);
      expect(await app.prisma.user.count({ where: { id: target.id } })).toBe(1);
    });

    it('R14 has no way to change or delete a login attempt', async () => {
      const administrator = await userAtWork({ role: 'ADMIN' });
      const { accessToken } = tokenPairSchema.parse((await login(administrator.email)).data);
      const [attempt] = await attemptsOf(administrator.email);

      for (const path of [
        '/login-attempts',
        `/login-attempts/${attempt?.id}`,
        `/auth/login-attempts/${attempt?.id}`,
      ]) {
        expect((await app.api.patch(path, { token: accessToken, body: {} })).status).toBe(404);
        expect((await app.api.delete(path, { token: accessToken })).status).toBe(404);
      }
      expect(await app.prisma.loginAttempt.count()).toBe(1);
    });
  });
});
