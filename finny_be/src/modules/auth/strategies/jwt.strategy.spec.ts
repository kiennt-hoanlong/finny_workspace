import { EApiErrorCode, EUserRole } from '@finny/shared';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { IAuthUser, IJwtPayload } from '../../../common/interfaces/auth-user.interface';
import { TEnv } from '../../../config/env.schema';
import { SessionsService } from '../../sessions/sessions.service';
import { JwtStrategy } from './jwt.strategy';

const SESSION_ID = 'session-1';
const caller: IAuthUser = {
  id: 'user-1',
  email: 'ada@example.com',
  role: EUserRole.User,
  sessionId: SESSION_ID,
  mustChangePassword: false,
  activeCompanyId: null,
  hasResigned: false,
};
const claims: IJwtPayload = { sub: caller.id, sid: SESSION_ID };

type TOutcome = { user: unknown } | { refused: true } | { failure: unknown };

describe('JwtStrategy', () => {
  const sessions = {
    findUser: jest.fn<Promise<IAuthUser | null>, [string]>(),
    wasEndedByRoleChange: jest.fn<Promise<boolean>, [string]>(),
  };
  // Every setting answers its own name, so the access secret is the text 'JWT_ACCESS_SECRET'.
  const strategy = new JwtStrategy(
    { get: (key: string) => key } as unknown as ConfigService<TEnv, true>,
    sessions as unknown as SessionsService,
  );
  const jwt = new JwtService();
  const sign = (payload: object, secret = 'JWT_ACCESS_SECRET'): string =>
    jwt.sign(payload, { secret });

  /** Runs the strategy the way Passport does for one request, and answers how it ended. */
  const authenticate = (authorization?: string): Promise<TOutcome> =>
    new Promise((resolve) => {
      // Passport gives every request its own copy of the strategy, carrying these callbacks.
      const attempt = Object.assign(Object.create(strategy) as JwtStrategy, {
        success: (user: unknown): void => resolve({ user }),
        fail: (): void => resolve({ refused: true }),
        error: (failure: unknown): void => resolve({ failure }),
      });
      const headers = authorization === undefined ? {} : { authorization };
      attempt.authenticate({ headers } as unknown as Request);
    });

  beforeEach(() => {
    jest.resetAllMocks();
    sessions.findUser.mockResolvedValue(caller);
    sessions.wasEndedByRoleChange.mockResolvedValue(false);
  });

  describe('a request', () => {
    it('comes in as the owner of the session named by a bearer token signed with the access secret', async () => {
      await expect(authenticate(`Bearer ${sign(claims)}`)).resolves.toEqual({ user: caller });

      expect(sessions.findUser).toHaveBeenCalledWith(SESSION_ID);
    });

    it.each([
      ['without a token', (): string | undefined => undefined],
      [
        'with a token signed with another secret, such as a refresh token',
        (): string => `Bearer ${sign(claims, 'JWT_REFRESH_SECRET')}`,
      ],
      [
        'with a token that has expired',
        (): string => `Bearer ${sign({ ...claims, exp: Math.floor(Date.now() / 1000) - 60 })}`,
      ],
    ])('is refused %s, and no session is looked up', async (_case, header) => {
      await expect(authenticate(header())).resolves.toEqual({ refused: true });

      expect(sessions.findUser).not.toHaveBeenCalled();
      expect(sessions.wasEndedByRoleChange).not.toHaveBeenCalled();
    });

    it('is turned away with 401 when its token is still valid but its session has ended', async () => {
      sessions.findUser.mockResolvedValue(null);

      const outcome = await authenticate(`Bearer ${sign(claims)}`);

      expect(outcome).toEqual({ failure: expect.any(UnauthorizedException) as unknown });
    });
  });

  describe('validate', () => {
    it('answers the caller as the session knows them, whoever the token names', async () => {
      const promoted = { ...caller, role: EUserRole.Admin };
      sessions.findUser.mockResolvedValue(promoted);

      await expect(strategy.validate({ sub: 'someone-else', sid: SESSION_ID })).resolves.toBe(
        promoted,
      );
    });

    it('refuses a token whose session has ended or expired', async () => {
      sessions.findUser.mockResolvedValue(null);

      await expect(strategy.validate(claims)).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('says so when a change of roles ended the session (UC 4.1, 6a)', async () => {
      sessions.findUser.mockResolvedValue(null);
      sessions.wasEndedByRoleChange.mockResolvedValue(true);

      await expect(strategy.validate(claims)).rejects.toMatchObject({
        status: 401,
        code: EApiErrorCode.SessionEndedByRoleChange,
      });
      expect(sessions.wasEndedByRoleChange).toHaveBeenCalledWith(SESSION_ID);
    });

    it('asks for no reason while the session is live', async () => {
      await strategy.validate(claims);

      expect(sessions.wasEndedByRoleChange).not.toHaveBeenCalled();
    });

    it.each([
      ['has no session id, like one issued before sessions existed', { sub: caller.id }],
      ['carries a session id that is not a string', { sub: caller.id, sid: 42 }],
    ])('refuses a token that %s without looking anything up', async (_case, payload) => {
      await expect(
        strategy.validate(payload as unknown as Partial<IJwtPayload>),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(sessions.findUser).not.toHaveBeenCalled();
      expect(sessions.wasEndedByRoleChange).not.toHaveBeenCalled();
    });
  });
});
