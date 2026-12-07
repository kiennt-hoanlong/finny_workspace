import { createHash } from 'node:crypto';
import { EApiErrorCode, EUserRole } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { AppException } from '../../common/exceptions/app.exception';
import { IJwtPayload } from '../../common/interfaces/auth-user.interface';
import { TEnv } from '../../config/env.schema';
import {
  INewSession,
  ISessionForRefresh,
  ISessionRotation,
  SessionsService,
} from '../sessions/sessions.service';
import { UserCredentialsService } from '../users/user-credentials.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { ILoginAttempt, LoginAttemptsService } from './login-attempts.service';
import { RegistrationOtpService } from './registration-otp.service';

jest.mock('argon2', () => ({
  hash: jest.fn().mockResolvedValue('hashed'),
  verify: jest.fn(),
}));

const verify = argon2.verify as jest.MockedFunction<typeof argon2.verify>;

const stored = {
  id: 'user-1',
  email: 'ada@example.com',
  role: EUserRole.User,
  passwordHash: 'stored-password-hash',
};
const view = {
  id: stored.id,
  email: stored.email,
  name: 'Ada',
  role: stored.role,
  emailVerifiedAt: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

const ACCESS_TOKEN = 'new-access-token';
const REFRESH_TOKEN = 'new-refresh-token';
const pair = { accessToken: ACCESS_TOKEN, refreshToken: REFRESH_TOKEN };
/** The `exp` claim of every refresh token signed here, and the moment it stands for. */
const REFRESH_EXP = 2_000_000_000;
const refreshExpiry = new Date(REFRESH_EXP * 1000);

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

interface IRefusal {
  code: EApiErrorCode;
  status: number;
  retryAfterSeconds?: number;
}

/** The business rule a call was refused with, or undefined if it failed any other way. */
const refusalOf = async (action: Promise<unknown>): Promise<IRefusal | undefined> => {
  const error: unknown = await action.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  return error instanceof AppException
    ? { code: error.code, status: error.getStatus(), retryAfterSeconds: error.retryAfterSeconds }
    : undefined;
};

const invalidCredentials: IRefusal = {
  code: EApiErrorCode.InvalidCredentials,
  status: HttpStatus.UNAUTHORIZED,
  retryAfterSeconds: undefined,
};
const invalidRefreshToken: IRefusal = {
  code: EApiErrorCode.InvalidRefreshToken,
  status: HttpStatus.UNAUTHORIZED,
  retryAfterSeconds: undefined,
};
const lockedFor = (seconds: number): IRefusal => ({
  code: EApiErrorCode.LoginLocked,
  status: HttpStatus.TOO_MANY_REQUESTS,
  retryAfterSeconds: seconds,
});

describe('AuthService', () => {
  const usersService = { create: jest.fn(), findOne: jest.fn() };
  const credentials = { findByEmail: jest.fn() };
  const sessions = {
    start: jest.fn<Promise<void>, [INewSession]>(),
    findForRefresh: jest.fn<Promise<ISessionForRefresh | null>, [string]>(),
    rotate: jest.fn<Promise<boolean>, [string, ISessionRotation]>(),
    end: jest.fn<Promise<void>, [string]>(),
  };
  const jwtService = {
    signAsync: jest.fn<Promise<string>, [IJwtPayload, JwtSignOptions]>(),
    verifyAsync: jest.fn(),
    decode: jest.fn(),
  };
  const loginAttempts = {
    begin: jest.fn<Promise<ILoginAttempt>, [string]>(),
    reset: jest.fn<Promise<void>, [string]>(),
  };
  const registrationOtp = { request: jest.fn(), verify: jest.fn() };
  // Every setting answers its own name, so a secret shows which setting it was read from.
  const service = new AuthService(
    usersService as unknown as UsersService,
    credentials as unknown as UserCredentialsService,
    sessions as unknown as SessionsService,
    jwtService as unknown as JwtService,
    { get: (key: string) => key } as unknown as ConfigService<TEnv, true>,
    loginAttempts as unknown as LoginAttemptsService,
    registrationOtp as unknown as RegistrationOtpService,
  );

  /** The session a call opened, as it was handed to the sessions table. */
  const openedSession = (call = 0): INewSession => {
    const session = sessions.start.mock.calls[call]?.[0];
    if (!session) {
      throw new Error(`No session was opened by call ${call}`);
    }
    return session;
  };
  /** What the tokens signed so far were signed with, in the order they were asked for. */
  const signatures = (): { payload: IJwtPayload; options: JwtSignOptions }[] =>
    jwtService.signAsync.mock.calls.map(([payload, options]) => ({ payload, options }));

  beforeEach(() => {
    jest.resetAllMocks();
    verify.mockResolvedValue(false);
    loginAttempts.begin.mockResolvedValue({ lockedFor: 0, locksOnFailure: 0 });
    credentials.findByEmail.mockResolvedValue(stored);
    usersService.findOne.mockResolvedValue(view);
    sessions.rotate.mockResolvedValue(true);
    jwtService.signAsync.mockImplementation((_payload, options) =>
      Promise.resolve(options.secret === 'JWT_REFRESH_SECRET' ? REFRESH_TOKEN : ACCESS_TOKEN),
    );
    jwtService.decode.mockReturnValue({ exp: REFRESH_EXP });
  });

  describe('login', () => {
    const input = { email: stored.email, password: 'secret1' };
    const failures: [string, typeof stored | null][] = [
      ['a wrong password', stored],
      ['an unknown email', null],
    ];

    it('refuses a locked address without looking the user up or checking the password', async () => {
      loginAttempts.begin.mockResolvedValue({ lockedFor: 120, locksOnFailure: 0 });
      verify.mockResolvedValue(true);

      await expect(refusalOf(service.login(input))).resolves.toEqual(lockedFor(120));

      expect(loginAttempts.begin).toHaveBeenCalledWith(input.email);
      expect(credentials.findByEmail).not.toHaveBeenCalled();
      expect(verify).not.toHaveBeenCalled();
      expect(sessions.start).not.toHaveBeenCalled();
      // The right password of a locked address must not lift the lock either.
      expect(loginAttempts.reset).not.toHaveBeenCalled();
    });

    it('checks no password when the try could not be counted', async () => {
      const failure = new Error('Redis is down');
      loginAttempts.begin.mockRejectedValue(failure);

      await expect(service.login(input)).rejects.toBe(failure);

      expect(credentials.findByEmail).not.toHaveBeenCalled();
      expect(verify).not.toHaveBeenCalled();
    });

    it.each(failures)(
      'answers INVALID_CREDENTIALS for %s while tries are left, and gives none of them back',
      async (_case, found) => {
        credentials.findByEmail.mockResolvedValue(found);

        await expect(refusalOf(service.login(input))).resolves.toEqual(invalidCredentials);

        expect(loginAttempts.reset).not.toHaveBeenCalled();
        expect(sessions.start).not.toHaveBeenCalled();
      },
    );

    it.each(failures)(
      'answers LOGIN_LOCKED with the seconds to wait for %s on the last try',
      async (_case, found) => {
        loginAttempts.begin.mockResolvedValue({ lockedFor: 0, locksOnFailure: 900 });
        credentials.findByEmail.mockResolvedValue(found);

        await expect(refusalOf(service.login(input))).resolves.toEqual(lockedFor(900));

        expect(loginAttempts.reset).not.toHaveBeenCalled();
        expect(sessions.start).not.toHaveBeenCalled();
      },
    );

    it('checks the password against the stored hash of the account', async () => {
      await service.login(input).catch(() => undefined);

      expect(verify).toHaveBeenCalledTimes(1);
      expect(verify).toHaveBeenCalledWith(stored.passwordHash, input.password);
    });

    it('still spends one argon2 verification on an unknown email, so it takes as long as a real one', async () => {
      credentials.findByEmail.mockResolvedValue(null);
      // Even a hash that happened to match must not sign anybody in.
      verify.mockResolvedValue(true);

      await expect(refusalOf(service.login(input))).resolves.toEqual(invalidCredentials);

      // The hash of a random value made at start-up stands in for the missing one.
      expect(verify).toHaveBeenCalledTimes(1);
      expect(verify).toHaveBeenCalledWith('hashed', input.password);
      expect(sessions.start).not.toHaveBeenCalled();
    });

    it.each([
      ['with tries left', { lockedFor: 0, locksOnFailure: 0 }],
      ['on the last try', { lockedFor: 0, locksOnFailure: 900 }],
    ])(
      'a right password %s gives the tries back and returns the user with a pair',
      async (_case, attempt) => {
        loginAttempts.begin.mockResolvedValue(attempt);
        verify.mockResolvedValue(true);

        await expect(service.login(input)).resolves.toEqual({ user: view, ...pair });

        expect(loginAttempts.reset).toHaveBeenCalledTimes(1);
        expect(loginAttempts.reset).toHaveBeenCalledWith(input.email);
        expect(usersService.findOne).toHaveBeenCalledWith(stored.id);
      },
    );

    it('opens a session of the user that keeps a SHA-256 of the refresh token, never the token', async () => {
      verify.mockResolvedValue(true);

      await service.login(input);

      expect(sessions.start).toHaveBeenCalledTimes(1);
      const session = openedSession();
      expect(session).toEqual({
        id: session.id,
        userId: stored.id,
        refreshTokenHash: sha256(REFRESH_TOKEN),
        // The session lives exactly as long as the refresh token it was opened with.
        expiresAt: refreshExpiry,
      });
      expect(JSON.stringify(sessions.start.mock.calls)).not.toContain(REFRESH_TOKEN);
      expect(jwtService.decode).toHaveBeenCalledWith(REFRESH_TOKEN);
    });

    it('names the user and the session it opened in both tokens, and signs each with its own secret and lifetime', async () => {
      verify.mockResolvedValue(true);

      await service.login(input);

      const claims = { sub: stored.id, sid: openedSession().id };
      const [access, refresh] = signatures();
      expect(signatures()).toHaveLength(2);
      expect(access).toEqual({
        payload: claims,
        options: { secret: 'JWT_ACCESS_SECRET', expiresIn: 'JWT_ACCESS_EXPIRES_IN' },
      });
      expect(refresh?.payload).toEqual(claims);
      expect(refresh?.options).toMatchObject({
        secret: 'JWT_REFRESH_SECRET',
        expiresIn: 'JWT_REFRESH_EXPIRES_IN',
      });
    });

    it('gives every login a session of its own, so ending one leaves the others signed in', async () => {
      verify.mockResolvedValue(true);

      await service.login(input);
      await service.login(input);

      expect(sessions.start).toHaveBeenCalledTimes(2);
      expect(openedSession(0).id).toMatch(/^[0-9a-f-]{36}$/);
      expect(openedSession(1).id).not.toBe(openedSession(0).id);
    });
  });

  describe('refresh', () => {
    const SESSION_ID = 'session-1';
    const presented = 'presented-refresh-token';
    const owner = { id: stored.id, email: stored.email, role: stored.role, sessionId: SESSION_ID };
    const live: ISessionForRefresh = { refreshTokenHash: sha256(presented), user: owner };

    beforeEach(() => {
      jwtService.verifyAsync.mockResolvedValue({ sub: stored.id, sid: SESSION_ID });
      sessions.findForRefresh.mockResolvedValue(live);
    });

    it('exchanges the current token of a live session for a new pair', async () => {
      await expect(service.refresh(presented)).resolves.toEqual(pair);

      expect(jwtService.verifyAsync).toHaveBeenCalledWith(presented, {
        secret: 'JWT_REFRESH_SECRET',
      });
      expect(sessions.findForRefresh).toHaveBeenCalledWith(SESSION_ID);
      expect(sessions.end).not.toHaveBeenCalled();
    });

    it('makes the new refresh token the only one the session accepts, and lets the session live as long as it', async () => {
      await service.refresh(presented);

      expect(sessions.rotate).toHaveBeenCalledTimes(1);
      // `from` makes the swap conditional: it only happens while the presented token is current.
      expect(sessions.rotate).toHaveBeenCalledWith(SESSION_ID, {
        from: sha256(presented),
        to: sha256(REFRESH_TOKEN),
        expiresAt: refreshExpiry,
      });
    });

    it('never hands the sessions table a token, only hashes', async () => {
      await service.refresh(presented);

      const sent = JSON.stringify([sessions.rotate.mock.calls, sessions.findForRefresh.mock.calls]);
      expect(sent).not.toContain(presented);
      expect(sent).not.toContain(REFRESH_TOKEN);
      expect(sessions.rotate.mock.calls[0]?.[1].to).toMatch(/^[0-9a-f]{64}$/);
    });

    it('keeps the session and signs for its owner, whoever the token says it is', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 'someone-else', sid: SESSION_ID });

      await service.refresh(presented);

      // The same session goes on: no new one is opened, and both tokens name it.
      expect(sessions.start).not.toHaveBeenCalled();
      expect(signatures().map(({ payload }) => payload)).toEqual([
        { sub: stored.id, sid: SESSION_ID },
        { sub: stored.id, sid: SESSION_ID },
      ]);
    });

    it('gives every refresh token an id of its own, so two signed in the same second differ', async () => {
      await service.refresh(presented);
      await service.refresh(presented);

      const ids = signatures()
        .filter(({ options }) => options.secret === 'JWT_REFRESH_SECRET')
        .map(({ options }) => options.jwtid);
      expect(ids).toHaveLength(2);
      expect(ids[0]).toEqual(expect.any(String));
      expect(ids[1]).toEqual(expect.any(String));
      expect(ids[0]).not.toBe(ids[1]);
    });

    it('ends the session when the token is one of its earlier ones, and refuses it', async () => {
      // The session has moved on: it now accepts the token that replaced the presented one.
      sessions.findForRefresh.mockResolvedValue({
        ...live,
        refreshTokenHash: sha256('the-token-that-replaced-it'),
      });

      await expect(refusalOf(service.refresh(presented))).resolves.toEqual(invalidRefreshToken);

      // Either the thief or the owner is replaying it. Nobody can tell which, so both lose it.
      expect(sessions.end).toHaveBeenCalledTimes(1);
      expect(sessions.end).toHaveBeenCalledWith(SESSION_ID);
      expect(sessions.rotate).not.toHaveBeenCalled();
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it('refuses the loser of two simultaneous refreshes without ending the session of the winner', async () => {
      sessions.rotate.mockResolvedValue(false);

      await expect(refusalOf(service.refresh(presented))).resolves.toEqual(invalidRefreshToken);

      expect(sessions.end).not.toHaveBeenCalled();
    });

    it.each([
      ['has no session id', { sub: stored.id }],
      ['carries a session id that is not a string', { sub: stored.id, sid: 42 }],
    ])('refuses a token that %s without reading any session', async (_case, payload) => {
      jwtService.verifyAsync.mockResolvedValue(payload);

      await expect(refusalOf(service.refresh(presented))).resolves.toEqual(invalidRefreshToken);

      expect(sessions.findForRefresh).not.toHaveBeenCalled();
      expect(sessions.rotate).not.toHaveBeenCalled();
      expect(sessions.end).not.toHaveBeenCalled();
    });

    it('refuses a token whose session has ended or expired', async () => {
      sessions.findForRefresh.mockResolvedValue(null);

      await expect(refusalOf(service.refresh(presented))).resolves.toEqual(invalidRefreshToken);

      expect(sessions.rotate).not.toHaveBeenCalled();
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it('refuses a token whose signature or expiry is wrong before it reads any session', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('invalid signature'));

      await expect(refusalOf(service.refresh(presented))).resolves.toEqual(invalidRefreshToken);

      expect(sessions.findForRefresh).not.toHaveBeenCalled();
      expect(sessions.end).not.toHaveBeenCalled();
    });
  });

  describe('register', () => {
    const input = { email: stored.email, password: 'Secret-1', name: 'Ada', otp: '123456' };

    beforeEach(() => usersService.create.mockResolvedValue(view));

    it('consumes the code before it creates the account', async () => {
      registrationOtp.verify.mockRejectedValue(new Error('bad code'));

      await expect(service.register(input)).rejects.toThrow('bad code');

      expect(registrationOtp.verify).toHaveBeenCalledWith(input.email, input.otp);
      expect(usersService.create).not.toHaveBeenCalled();
      expect(sessions.start).not.toHaveBeenCalled();
    });

    it('creates the account, signs it in with a first session and returns the user with the pair', async () => {
      await expect(service.register(input)).resolves.toEqual({ user: view, ...pair });

      expect(usersService.create).toHaveBeenCalledWith({
        email: input.email,
        password: input.password,
        name: input.name,
      });
      expect(openedSession()).toMatchObject({
        userId: view.id,
        refreshTokenHash: sha256(REFRESH_TOKEN),
      });
    });

    it('opens no session when the account could not be created', async () => {
      const taken = new AppException(HttpStatus.CONFLICT, EApiErrorCode.EmailTaken, 'Email taken');
      usersService.create.mockRejectedValue(taken);

      await expect(service.register(input)).rejects.toBe(taken);

      expect(sessions.start).not.toHaveBeenCalled();
    });
  });

  it('logout ends the session of the caller and no other', async () => {
    await service.logout('session-1');

    expect(sessions.end).toHaveBeenCalledTimes(1);
    expect(sessions.end).toHaveBeenCalledWith('session-1');
  });
});
