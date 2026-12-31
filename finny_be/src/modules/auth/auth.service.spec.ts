import { createHash } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditSource,
  ELoginMethod,
  ELoginNotice,
} from '@finny/shared';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { LoginFailureReason, SessionEndReason, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { TUserCredentials, UserCredentialsService } from '../users/user-credentials.service';
import { UsersService } from '../users/users.service';
import { INVALID_EMAIL_MARK } from './auth.rules';
import { AuthService } from './auth.service';
import { LoginAttemptsService } from './login-attempts.service';
import { TemporaryLockService } from './temporary-lock.service';
import { WorkingCompanyService } from './working-company.service';

jest.mock('argon2', () => ({ hash: jest.fn(), verify: jest.fn() }));

const NOW = new Date('2026-06-01T09:05:00.000Z');
const LOCK_END = new Date('2026-06-01T09:20:00.000Z');
const IP = '203.0.113.10';
const EMAIL = 'qc@mindra.vn';
const audit: IAuditContext = {
  source: EAuditSource.User,
  actorId: null,
  companyId: null,
  ip: IP,
  userAgent: 'Chrome',
  traceId: 'trace-1',
  runBy: null,
};
const account: TUserCredentials = {
  id: 'user-1',
  passwordHash: 'stored-hash',
  status: UserStatus.ACTIVE,
  mustChangePassword: false,
  tempPasswordUntil: null,
  defaultCompanyId: 'company-1',
};
const company = { id: 'company-1', code: 'MDR', name: 'Mindra', isActive: true };
const view = { id: account.id, email: EMAIL, name: 'QC' };

const codeOf = async (work: Promise<unknown>): Promise<unknown> => {
  try {
    await work;
    return undefined;
  } catch (error) {
    return error instanceof AppException ? error.code : error;
  }
};

// The rules that need the database (counting, locking once, one login saved whole) are covered by
// test/login.e2e-spec.ts. Here: the order of the checks and what each branch touches.
describe('AuthService', () => {
  const tx = {
    notificationOutbox: { count: jest.fn(), create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    serializable: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  };
  const users = { findOne: jest.fn(), hasResigned: jest.fn() };
  const credentials = { findByEmail: jest.fn(), confirmSignIn: jest.fn() };
  const sessions = {
    start: jest.fn(),
    end: jest.fn(),
    findForRefresh: jest.fn(),
    rotate: jest.fn(),
    switchCompany: jest.fn(),
    wasEndedByRoleChange: jest.fn(),
  };
  const jwt = { signAsync: jest.fn(), verifyAsync: jest.fn() };
  const attempts = {
    begin: jest.fn(),
    lock: jest.fn(),
    reset: jest.fn(),
    giveBack: jest.fn(),
    record: jest.fn(),
  };
  const workingCompany = {
    chooseAtLogin: jest.fn(),
    findById: jest.fn(),
    findRoleCompanyIds: jest.fn(),
    isAdministrator: jest.fn(),
    isActiveDirector: jest.fn(),
  };
  const permissions = { findHeld: jest.fn(), findHeldAtRoot: jest.fn() };
  const notifications = { record: jest.fn(), dispatch: jest.fn(), hasRecent: jest.fn() };
  const auditLog = { record: jest.fn() };
  const verify = jest.mocked(argon2.verify);
  let service: AuthService;

  const login = (email = EMAIL, password = 'Passw0rd!') =>
    service.login({ email, password }, audit);
  const recordedReasons = (): unknown[] =>
    attempts.record.mock.calls.map(
      ([attempt]: [{ failureReason: unknown }]) => attempt.failureReason,
    );

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: NOW });
    prisma.$transaction.mockImplementation((work) => work(tx));
    prisma.serializable.mockImplementation((work) => work(tx));
    jest.mocked(argon2.hash).mockResolvedValue('dummy-hash');
    jwt.signAsync.mockResolvedValueOnce('access').mockResolvedValueOnce('refresh');
    attempts.begin.mockResolvedValue({ lockedUntil: null, isLast: false, isOverLimit: false });
    credentials.findByEmail.mockResolvedValue(account);
    credentials.confirmSignIn.mockResolvedValue(true);
    verify.mockResolvedValue(true);
    users.findOne.mockResolvedValue(view);
    workingCompany.chooseAtLogin.mockResolvedValue({ activeCompany: company, notice: null });
    workingCompany.findRoleCompanyIds.mockResolvedValue([]);
    workingCompany.isAdministrator.mockResolvedValue(false);
    workingCompany.isActiveDirector.mockResolvedValue(false);
    users.hasResigned.mockResolvedValue(false);
    permissions.findHeld.mockResolvedValue(['FIN-01.view']);
    permissions.findHeldAtRoot.mockResolvedValue(['FIN-02.view']);
    notifications.record.mockResolvedValue('notice-1');
    notifications.hasRecent.mockResolvedValue(false);
    service = new AuthService(
      prisma as unknown as PrismaService,
      users as unknown as UsersService,
      credentials as unknown as UserCredentialsService,
      sessions as unknown as SessionsService,
      jwt as unknown as JwtService,
      { get: () => 'setting' } as unknown as ConfigService<TEnv, true>,
      attempts as unknown as LoginAttemptsService,
      workingCompany as unknown as WorkingCompanyService,
      // The real one, on the same fakes: locking is part of what a login does.
      new TemporaryLockService(
        prisma as unknown as PrismaService,
        attempts as unknown as LoginAttemptsService,
        workingCompany as unknown as WorkingCompanyService,
        auditLog as unknown as AuditLogService,
        notifications as unknown as NotificationsService,
        { get: () => 5 } as unknown as ConfigService<TEnv, true>,
      ),
      permissions as unknown as PermissionsService,
      auditLog as unknown as AuditLogService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('login', () => {
    it('counts the try under the normalised email before anything else', async () => {
      await login('  QC@Mindra.vn ');

      expect(attempts.begin).toHaveBeenCalledWith(LoginAttemptsService.hashEmail(EMAIL), IP);
      expect(credentials.findByEmail).toHaveBeenCalledWith(EMAIL);
      expect(attempts.begin.mock.invocationCallOrder[0]).toBeLessThan(
        verify.mock.invocationCallOrder[0] ?? 0,
      );
    });

    it('does not look at the password while the pair is locked', async () => {
      attempts.begin.mockResolvedValue({
        lockedUntil: LOCK_END,
        isLast: false,
        isOverLimit: false,
      });

      await expect(codeOf(login())).resolves.toBe(EApiErrorCode.LoginLocked);

      expect(verify).not.toHaveBeenCalled();
      expect(recordedReasons()).toEqual([LoginFailureReason.TEMP_LOCKED]);
      expect(sessions.start).not.toHaveBeenCalled();
    });

    it('verifies against a dummy hash for an unknown email, so it takes as long as a real one', async () => {
      credentials.findByEmail.mockResolvedValue(null);
      verify.mockResolvedValue(false);

      await expect(codeOf(login())).resolves.toBe(EApiErrorCode.InvalidCredentials);

      expect(verify).toHaveBeenCalledWith('dummy-hash', 'Passw0rd!');
      expect(recordedReasons()).toEqual([LoginFailureReason.UNKNOWN_EMAIL]);
    });

    it('never looks up an input that is not an email, and stores the mark instead of it', async () => {
      verify.mockResolvedValue(false);

      await expect(codeOf(login('<b>abc</b>'))).resolves.toBe(EApiErrorCode.InvalidCredentials);

      expect(credentials.findByEmail).not.toHaveBeenCalled();
      expect(verify).toHaveBeenCalledTimes(1);
      expect(attempts.record).toHaveBeenCalledWith({
        emailInput: INVALID_EMAIL_MARK,
        userId: null,
        ip: IP,
        method: ELoginMethod.Password,
        failureReason: LoginFailureReason.INVALID_EMAIL,
      });
    });

    it('answers a wrong password like an unknown email', async () => {
      verify.mockResolvedValue(false);

      await expect(codeOf(login())).resolves.toBe(EApiErrorCode.InvalidCredentials);

      expect(recordedReasons()).toEqual([LoginFailureReason.WRONG_PASSWORD]);
      expect(attempts.lock).not.toHaveBeenCalled();
    });

    describe('the wrong password that reaches the limit', () => {
      beforeEach(() => {
        attempts.begin.mockResolvedValue({ lockedUntil: null, isLast: true, isOverLimit: false });
        verify.mockResolvedValue(false);
        attempts.lock.mockResolvedValue({ lockedUntil: LOCK_END, isStarter: true });
      });

      it('locks the pair, logs it as done by the system and queues a notice to the owner', async () => {
        workingCompany.findRoleCompanyIds.mockResolvedValue(['company-1']);

        await expect(codeOf(login())).resolves.toBe(EApiErrorCode.LoginLockStarted);

        expect(auditLog.record).toHaveBeenCalledWith(
          tx,
          { ...audit, actorId: null, companyId: null },
          expect.objectContaining({
            action: EAuditAction.TempLock,
            objectId: account.id,
            relatedCompanyIds: ['company-1'],
            after: { email: EMAIL, ip: IP, lockedUntil: LOCK_END.toISOString() },
          }),
        );
        expect(notifications.record).toHaveBeenCalledWith(
          tx,
          expect.objectContaining({ recipientUserId: account.id }),
        );
        expect(notifications.dispatch).toHaveBeenCalledWith('notice-1');
      });

      it('queues no second notice within the hour', async () => {
        notifications.hasRecent.mockResolvedValue(true);

        await login().catch(() => undefined);

        expect(auditLog.record).toHaveBeenCalledTimes(1);
        expect(notifications.record).not.toHaveBeenCalled();
      });

      it('notifies nobody for an email without an account', async () => {
        credentials.findByEmail.mockResolvedValue(null);

        await expect(codeOf(login())).resolves.toBe(EApiErrorCode.LoginLockStarted);

        expect(notifications.hasRecent).not.toHaveBeenCalled();
        expect(notifications.record).not.toHaveBeenCalled();
      });

      it('answers like any wrong password when another try locked the pair first', async () => {
        attempts.lock.mockResolvedValue({ lockedUntil: LOCK_END, isStarter: false });

        await expect(codeOf(login())).resolves.toBe(EApiErrorCode.InvalidCredentials);
        expect(auditLog.record).not.toHaveBeenCalled();
      });
    });

    describe('a try counted past the limit while no lock is stored', () => {
      beforeEach(() => {
        attempts.begin.mockResolvedValue({ lockedUntil: null, isLast: false, isOverLimit: true });
      });

      it('locks the pair itself, without looking at the password', async () => {
        attempts.lock.mockResolvedValue({ lockedUntil: LOCK_END, isStarter: true });

        await expect(codeOf(login())).resolves.toBe(EApiErrorCode.LoginLockStarted);

        expect(verify).not.toHaveBeenCalled();
        expect(auditLog.record).toHaveBeenCalledTimes(1);
        expect(recordedReasons()).toEqual([LoginFailureReason.TEMP_LOCKED]);
      });

      it('answers "locked" when the try that reached the limit locked it meanwhile', async () => {
        attempts.lock.mockResolvedValue({ lockedUntil: LOCK_END, isStarter: false });

        await expect(codeOf(login())).resolves.toBe(EApiErrorCode.LoginLocked);
        expect(auditLog.record).not.toHaveBeenCalled();
      });
    });

    describe('with the right password', () => {
      it.each([
        [
          'a locked account',
          { status: UserStatus.LOCKED },
          LoginFailureReason.ACCOUNT_LOCKED,
          [EApiErrorCode.AccountLocked, EApiErrorCode.AccountLockedAdministrator],
        ],
        [
          'a temporary password past its time',
          { mustChangePassword: true, tempPasswordUntil: new Date(NOW.getTime() - 1) },
          LoginFailureReason.TEMP_PASSWORD_EXPIRED,
          [
            EApiErrorCode.TemporaryPasswordExpired,
            EApiErrorCode.TemporaryPasswordExpiredAdministrator,
          ],
        ],
      ])(
        'refuses %s without counting a wrong try, and words it for an administrator',
        async (_case, state, reason, [code, administratorCode]) => {
          credentials.findByEmail.mockResolvedValue({ ...account, ...state });

          await expect(codeOf(login())).resolves.toBe(code);
          workingCompany.isAdministrator.mockResolvedValue(true);
          await expect(codeOf(login())).resolves.toBe(administratorCode);

          expect(attempts.giveBack).toHaveBeenCalledTimes(2);
          expect(recordedReasons()).toEqual([reason, reason]);
          expect(sessions.start).not.toHaveBeenCalled();
        },
      );

      it.each([false, true])(
        'tells someone who resigned that this is why the account is locked (administrator: %s)',
        async (isAdministrator) => {
          credentials.findByEmail.mockResolvedValue({ ...account, status: UserStatus.LOCKED });
          users.hasResigned.mockResolvedValue(true);
          workingCompany.isAdministrator.mockResolvedValue(isAdministrator);

          await expect(codeOf(login())).resolves.toBe(EApiErrorCode.AccountLockedResigned);

          expect(attempts.giveBack).toHaveBeenCalledTimes(1);
          expect(recordedReasons()).toEqual([LoginFailureReason.ACCOUNT_LOCKED]);
          expect(sessions.start).not.toHaveBeenCalled();
        },
      );

      it('lets a temporary password in while it has time left', async () => {
        credentials.findByEmail.mockResolvedValue({
          ...account,
          mustChangePassword: true,
          tempPasswordUntil: new Date(NOW.getTime() + 1),
        });

        await expect(login()).resolves.toMatchObject({ user: { mustChangePassword: true } });
      });

      it('opens nothing when the password was replaced or the account locked during the check', async () => {
        credentials.confirmSignIn.mockResolvedValue(false);

        await expect(codeOf(login())).resolves.toBe(EApiErrorCode.InvalidCredentials);

        expect(sessions.start).not.toHaveBeenCalled();
        expect(auditLog.record).not.toHaveBeenCalled();
        // Still an attempt that did not get in: it is recorded like a wrong password.
        expect(recordedReasons()).toEqual([LoginFailureReason.WRONG_PASSWORD]);
      });

      it('says in the session that the user resigned everywhere (5c, QT-43.4 e)', async () => {
        workingCompany.chooseAtLogin.mockResolvedValue({
          activeCompany: null,
          notice: { code: ELoginNotice.Resigned, defaultCompanyName: null },
        });

        await expect(login()).resolves.toMatchObject({
          user: { hasResigned: true, activeCompany: null },
          notice: { code: ELoginNotice.Resigned },
        });
      });

      it('saves the whole login in one transaction and answers the session it opened', async () => {
        const notice = { code: ELoginNotice.NoRoleAtDefaultCompany, defaultCompanyName: 'Mindra' };
        workingCompany.chooseAtLogin.mockResolvedValue({ activeCompany: company, notice });

        await expect(login()).resolves.toEqual({
          user: {
            ...view,
            activeCompany: company,
            permissions: ['FIN-01.view'],
            rootPermissions: ['FIN-02.view'],
            isAdministrator: false,
            isActiveDirector: false,
            mustChangePassword: false,
            hasResigned: false,
          },
          notice,
          accessToken: 'access',
          refreshToken: 'refresh',
        });

        expect(attempts.reset).toHaveBeenCalledWith(tx, expect.any(String), IP);
        expect(credentials.confirmSignIn).toHaveBeenCalledWith(tx, account);
        expect(sessions.start).toHaveBeenCalledWith(
          tx,
          expect.objectContaining({ userId: account.id, activeCompanyId: company.id, ip: IP }),
        );
        expect(attempts.record).toHaveBeenCalledWith(
          expect.objectContaining({
            userId: account.id,
            method: ELoginMethod.Password,
            failureReason: null,
          }),
          tx,
        );
        expect(auditLog.record).toHaveBeenCalledWith(
          tx,
          { ...audit, actorId: account.id },
          expect.objectContaining({ action: EAuditAction.Login }),
        );
        // The refresh token itself is never stored.
        expect(JSON.stringify(sessions.start.mock.calls)).not.toContain('"refresh"');
      });
    });

    // QT-05b is gone: no answer waits, whatever it says and however many failures came before.
    it('H69 leaves no timer behind and tells nobody after a wrong password', async () => {
      verify.mockResolvedValue(false);

      await expect(codeOf(login())).resolves.toBe(EApiErrorCode.InvalidCredentials);

      expect(jest.getTimerCount()).toBe(0);
      expect(notifications.record).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('refuses a token that does not verify, without touching a session', async () => {
      jwt.verifyAsync.mockRejectedValue(new Error('bad signature'));

      await expect(codeOf(service.refresh('forged'))).resolves.toBe(
        EApiErrorCode.InvalidRefreshToken,
      );
      expect(sessions.findForRefresh).not.toHaveBeenCalled();
      expect(sessions.wasEndedByRoleChange).not.toHaveBeenCalled();
    });

    it.each([
      ['a change of roles', true, EApiErrorCode.SessionEndedByRoleChange],
      ['anything else', false, EApiErrorCode.InvalidRefreshToken],
    ])(
      'refuses the token of a session ended by %s (UC 4.1, 6a)',
      async (_what, wasEnded, expected) => {
        jwt.verifyAsync.mockResolvedValue({ sub: account.id, sid: 'session-1' });
        sessions.findForRefresh.mockResolvedValue(null);
        sessions.wasEndedByRoleChange.mockResolvedValue(wasEnded);

        await expect(codeOf(service.refresh('its-token'))).resolves.toBe(expected);
        expect(sessions.wasEndedByRoleChange).toHaveBeenCalledWith('session-1');
      },
    );

    it('gives that reason as well when the roles change while the token is exchanged', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: account.id, sid: 'session-1' });
      sessions.findForRefresh.mockResolvedValue({
        refreshTokenHash: createHash('sha256').update('its-token').digest('hex'),
        userId: account.id,
      });
      sessions.rotate.mockResolvedValue(false);
      sessions.wasEndedByRoleChange.mockResolvedValue(true);

      await expect(codeOf(service.refresh('its-token'))).resolves.toBe(
        EApiErrorCode.SessionEndedByRoleChange,
      );
    });

    it('looks up no session for a token that names none', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: account.id });

      await expect(codeOf(service.refresh('its-token'))).resolves.toBe(
        EApiErrorCode.InvalidRefreshToken,
      );
      expect(sessions.wasEndedByRoleChange).not.toHaveBeenCalled();
    });

    it('ends the session when the token is not the one it accepts next', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: account.id, sid: 'session-1' });
      sessions.findForRefresh.mockResolvedValue({
        refreshTokenHash: 'f'.repeat(64),
        userId: account.id,
      });

      await expect(codeOf(service.refresh('an-older-token'))).resolves.toBe(
        EApiErrorCode.InvalidRefreshToken,
      );
      expect(sessions.end).toHaveBeenCalledWith('session-1', {
        reason: SessionEndReason.REFRESH_REUSED,
      });
    });
  });

  it("logs out by ending the caller's own session, naming the caller", async () => {
    await service.logout({
      id: account.id,
      email: EMAIL,
      role: 'USER',
      sessionId: 'session-1',
      mustChangePassword: false,
      activeCompanyId: null,
      hasResigned: false,
    });

    expect(sessions.end).toHaveBeenCalledWith('session-1', {
      reason: SessionEndReason.LOGOUT,
      endedById: account.id,
    });
  });

  it.each([true, false])(
    'reads back the session with whether the user resigned (%s)',
    async (hasResigned) => {
      workingCompany.findById.mockResolvedValue(null);

      await expect(
        service.me({
          id: account.id,
          email: EMAIL,
          role: 'USER',
          sessionId: 'session-1',
          mustChangePassword: false,
          activeCompanyId: null,
          hasResigned,
        }),
      ).resolves.toMatchObject({ hasResigned, rootPermissions: [] });
    },
  );

  describe('switching the working company', () => {
    const caller = {
      id: account.id,
      email: EMAIL,
      role: 'USER' as const,
      sessionId: 'session-1',
      mustChangePassword: false,
      activeCompanyId: 'company-0',
      hasResigned: false,
    };

    it('answers the session as it is at the new company', async () => {
      sessions.switchCompany.mockResolvedValue(true);
      workingCompany.findById.mockResolvedValue(company);

      await expect(service.switchCompany(caller, company.id)).resolves.toMatchObject({
        activeCompany: company,
        permissions: ['FIN-01.view'],
        rootPermissions: ['FIN-02.view'],
      });
      expect(sessions.switchCompany).toHaveBeenCalledWith('session-1', account.id, company.id);
      expect(permissions.findHeld).toHaveBeenCalledWith(account.id, company.id);
    });

    it("leaves the accounting cells and FIN-03's writes out of an administrator's session, and says why (QT-31.5)", async () => {
      sessions.switchCompany.mockResolvedValue(true);
      workingCompany.findById.mockResolvedValue(company);
      workingCompany.isAdministrator.mockResolvedValue(true);
      permissions.findHeld.mockResolvedValue([
        'FIN-01.view',
        'FIN-02.view',
        'FIN-13.view',
        'FIN-21.view',
        'FIN-03.create',
        'FIN-03.delete',
        'FIN-03.export',
        'FIN-03.update',
        'FIN-03.view',
      ]);
      permissions.findHeldAtRoot.mockResolvedValue([
        'FIN-02.change_policy',
        'FIN-03.update',
        'FIN-03.view',
      ]);

      await expect(service.switchCompany(caller, company.id)).resolves.toMatchObject({
        permissions: ['FIN-01.view', 'FIN-03.export', 'FIN-03.view'],
        rootPermissions: ['FIN-03.view'],
        isAdministrator: true,
      });
    });

    it('says that the user is an active director (FIN-01 QT-10a f)', async () => {
      sessions.switchCompany.mockResolvedValue(true);
      workingCompany.findById.mockResolvedValue(company);
      workingCompany.isActiveDirector.mockResolvedValue(true);

      await expect(service.switchCompany(caller, company.id)).resolves.toMatchObject({
        isActiveDirector: true,
      });
      expect(workingCompany.isActiveDirector).toHaveBeenCalledWith(account.id);
    });

    it('refuses when the session did not move: the user holds no role there', async () => {
      sessions.switchCompany.mockResolvedValue(false);

      await expect(codeOf(service.switchCompany(caller, company.id))).resolves.toBe(
        EApiErrorCode.NoRoleAtCompany,
      );
      expect(users.findOne).not.toHaveBeenCalled();
    });
  });
});
