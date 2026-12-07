import { EApiErrorCode, EUserRole } from '@finny/shared';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { AppException } from '../../common/exceptions/app.exception';
import { UserCredentialsService } from '../users/user-credentials.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { LoginAttemptsService } from './login-attempts.service';
import { RegistrationOtpService } from './registration-otp.service';

jest.mock('argon2', () => ({
  hash: jest.fn().mockResolvedValue('hashed'),
  verify: jest.fn().mockResolvedValue(false),
}));

const verify = argon2.verify as jest.MockedFunction<typeof argon2.verify>;
const hash = argon2.hash as jest.MockedFunction<typeof argon2.hash>;

const stored = {
  id: 'user-1',
  email: 'ada@example.com',
  role: EUserRole.User,
  passwordHash: 'stored-password-hash',
  refreshTokenHash: 'stored-refresh-hash',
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

const codeOf = async (action: Promise<unknown>): Promise<EApiErrorCode | undefined> => {
  const error: unknown = await action.catch((caught: unknown) => caught);
  return error instanceof AppException ? error.code : undefined;
};

describe('AuthService', () => {
  const usersService = { create: jest.fn(), findOne: jest.fn() };
  const credentials = {
    findByEmail: jest.fn(),
    findById: jest.fn(),
    setRefreshTokenHash: jest.fn(),
  };
  const jwtService = { signAsync: jest.fn(), verifyAsync: jest.fn() };
  const loginAttempts = { getLockSeconds: jest.fn(), registerFailure: jest.fn(), reset: jest.fn() };
  const registrationOtp = { request: jest.fn(), verify: jest.fn() };
  const service = new AuthService(
    usersService as unknown as UsersService,
    credentials as unknown as UserCredentialsService,
    jwtService as unknown as JwtService,
    { get: (key: string) => key } as unknown as ConfigService<never, true>,
    loginAttempts as unknown as LoginAttemptsService,
    registrationOtp as unknown as RegistrationOtpService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    verify.mockResolvedValue(false);
    hash.mockResolvedValue('hashed');
    loginAttempts.getLockSeconds.mockResolvedValue(0);
    loginAttempts.registerFailure.mockResolvedValue(0);
    usersService.findOne.mockResolvedValue(view);
    jwtService.signAsync.mockResolvedValueOnce('access').mockResolvedValueOnce('refresh');
  });

  describe('login', () => {
    const input = { email: stored.email, password: 'secret1' };

    it('still verifies a hash when the email is unknown (constant work)', async () => {
      credentials.findByEmail.mockResolvedValue(null);

      await expect(codeOf(service.login(input))).resolves.toBe(EApiErrorCode.InvalidCredentials);
      // The hash of a random value made at start-up stands in for the missing one.
      expect(verify).toHaveBeenCalledWith('hashed', input.password);
      expect(loginAttempts.registerFailure).toHaveBeenCalledWith(input.email);
    });

    it('answers a wrong password exactly like an unknown email', async () => {
      credentials.findByEmail.mockResolvedValue(stored);

      await expect(codeOf(service.login(input))).resolves.toBe(EApiErrorCode.InvalidCredentials);
      expect(verify).toHaveBeenCalledWith(stored.passwordHash, input.password);
      expect(credentials.setRefreshTokenHash).not.toHaveBeenCalled();
    });

    it('refuses a locked email before it looks at the password', async () => {
      loginAttempts.getLockSeconds.mockResolvedValue(120);

      await expect(codeOf(service.login(input))).resolves.toBe(EApiErrorCode.LoginLocked);
      expect(credentials.findByEmail).not.toHaveBeenCalled();
      expect(verify).not.toHaveBeenCalled();
    });

    it('reports the lock when this failure is the one that triggers it', async () => {
      credentials.findByEmail.mockResolvedValue(stored);
      loginAttempts.registerFailure.mockResolvedValue(900);

      const error: unknown = await service.login(input).catch((caught: unknown) => caught);

      expect(error).toMatchObject({ code: EApiErrorCode.LoginLocked, retryAfterSeconds: 900 });
    });

    it('returns the user without secrets and stores only a hash of the refresh token', async () => {
      credentials.findByEmail.mockResolvedValue(stored);
      verify.mockResolvedValue(true);

      const result = await service.login(input);

      expect(result).toEqual({ user: view, accessToken: 'access', refreshToken: 'refresh' });
      expect(hash).toHaveBeenCalledWith('refresh');
      expect(credentials.setRefreshTokenHash).toHaveBeenCalledWith(stored.id, 'hashed');
      expect(loginAttempts.reset).toHaveBeenCalledWith(input.email);
    });
  });

  describe('refresh', () => {
    beforeEach(() => jwtService.verifyAsync.mockResolvedValue({ sub: stored.id }));

    it('rejects a token whose signature or expiry is wrong', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));

      await expect(codeOf(service.refresh('token'))).resolves.toBe(
        EApiErrorCode.InvalidRefreshToken,
      );
      expect(credentials.findById).not.toHaveBeenCalled();
    });

    it('rejects every token after logout or a password change cleared the stored hash', async () => {
      credentials.findById.mockResolvedValue({ ...stored, refreshTokenHash: null });

      await expect(codeOf(service.refresh('token'))).resolves.toBe(
        EApiErrorCode.InvalidRefreshToken,
      );
      expect(verify).not.toHaveBeenCalled();
    });

    it('rejects a token that was already rotated away', async () => {
      credentials.findById.mockResolvedValue(stored);

      await expect(codeOf(service.refresh('old-token'))).resolves.toBe(
        EApiErrorCode.InvalidRefreshToken,
      );
      expect(verify).toHaveBeenCalledWith(stored.refreshTokenHash, 'old-token');
    });

    it('rotates: the new refresh token replaces the stored one', async () => {
      credentials.findById.mockResolvedValue(stored);
      verify.mockResolvedValue(true);

      await expect(service.refresh('token')).resolves.toEqual({
        accessToken: 'access',
        refreshToken: 'refresh',
      });
      expect(credentials.setRefreshTokenHash).toHaveBeenCalledWith(stored.id, 'hashed');
    });
  });

  it('register consumes the code before it creates the account', async () => {
    registrationOtp.verify.mockRejectedValue(new Error('bad code'));

    await expect(
      service.register({ email: stored.email, password: 'secret1', name: 'Ada', otp: '000000' }),
    ).rejects.toThrow('bad code');
    expect(usersService.create).not.toHaveBeenCalled();
  });

  it('logout clears the stored refresh token hash', async () => {
    await service.logout(stored.id);

    expect(credentials.setRefreshTokenHash).toHaveBeenCalledWith(stored.id, null);
  });
});
