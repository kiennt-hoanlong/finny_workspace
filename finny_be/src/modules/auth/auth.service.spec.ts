import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { LoginAttemptsService } from './login-attempts.service';
import { RegistrationOtpService } from './registration-otp.service';

jest.mock('argon2', () => ({
  hash: jest.fn().mockResolvedValue('dummy-hash'),
  verify: jest.fn().mockResolvedValue(false),
}));

describe('AuthService.login', () => {
  const usersService = { findByEmail: jest.fn() };
  const loginAttempts = {
    getLockSeconds: jest.fn().mockResolvedValue(0),
    registerFailure: jest.fn().mockResolvedValue(0),
    reset: jest.fn(),
  };
  const service = new AuthService(
    usersService as unknown as UsersService,
    {} as JwtService,
    {} as ConfigService<never, true>,
    loginAttempts as unknown as LoginAttemptsService,
    {} as RegistrationOtpService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('still verifies a hash when the email is unknown (constant work)', async () => {
    usersService.findByEmail.mockResolvedValue(null);

    await expect(service.login({ email: 'ghost@example.com', password: 'x' })).rejects.toThrow(
      'Invalid credentials',
    );
    expect(argon2.verify).toHaveBeenCalledWith('dummy-hash', 'x');
    expect(loginAttempts.registerFailure).toHaveBeenCalledWith('ghost@example.com');
  });
});
