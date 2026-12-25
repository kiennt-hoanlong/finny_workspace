import { EApiErrorCode, EAuditSource } from '@finny/shared';
import * as argon2 from 'argon2';
import { AppException } from '../../common/exceptions/app.exception';
import { UserCredentialsService } from '../users/user-credentials.service';
import { LoginAttemptsService } from './login-attempts.service';
import { PasswordConfirmationService } from './password-confirmation.service';
import { TemporaryLockService } from './temporary-lock.service';

jest.mock('argon2', () => ({ verify: jest.fn() }));

const LOCK_END = new Date('2026-06-01T09:20:00.000Z');
const IP = '203.0.113.10';
const user = {
  id: 'user-1',
  email: 'qc@mindra.vn',
  role: 'USER' as const,
  sessionId: 'session-1',
  mustChangePassword: false,
  activeCompanyId: 'company-1',
  hasResigned: false,
};
const audit = {
  source: EAuditSource.User,
  actorId: user.id,
  companyId: 'company-1',
  ip: IP,
  userAgent: null,
  traceId: 'trace-1',
  runBy: null,
};
const EMAIL_HASH = LoginAttemptsService.hashEmail(user.email);

// How wrong passwords add up to a lock in the database is covered by test/access.e2e-spec.ts.
describe('PasswordConfirmationService', () => {
  const credentials = { findByEmail: jest.fn() };
  const attempts = { begin: jest.fn(), giveBack: jest.fn() };
  const temporaryLock = { start: jest.fn(), toError: jest.fn() };
  const verify = jest.mocked(argon2.verify);
  const service = new PasswordConfirmationService(
    credentials as unknown as UserCredentialsService,
    attempts as unknown as LoginAttemptsService,
    temporaryLock as unknown as TemporaryLockService,
  );
  const codeOf = async (password: string | undefined): Promise<unknown> => {
    try {
      await service.confirm(user, password, audit);
      return undefined;
    } catch (error) {
      return error instanceof AppException ? error.code : error;
    }
  };

  beforeEach(() => {
    jest.resetAllMocks();
    attempts.begin.mockResolvedValue({ lockedUntil: null, isLast: false, isOverLimit: false });
    credentials.findByEmail.mockResolvedValue({ passwordHash: 'stored-hash' });
    verify.mockResolvedValue(true);
    temporaryLock.toError.mockReturnValue(new Error('locked'));
  });

  it('refuses a missing password before it counts anything', async () => {
    await expect(codeOf(undefined)).resolves.toBe(EApiErrorCode.PasswordConfirmationRequired);
    expect(attempts.begin).not.toHaveBeenCalled();
  });

  it('accepts the right password and gives the try back', async () => {
    await expect(codeOf('right')).resolves.toBeUndefined();

    expect(attempts.begin).toHaveBeenCalledWith(EMAIL_HASH, IP);
    expect(verify).toHaveBeenCalledWith('stored-hash', 'right');
    expect(attempts.giveBack).toHaveBeenCalledWith(EMAIL_HASH, IP);
  });

  it('refuses a wrong password and keeps the try counted', async () => {
    verify.mockResolvedValue(false);

    await expect(codeOf('wrong')).resolves.toBe(EApiErrorCode.PasswordConfirmationWrong);
    expect(attempts.giveBack).not.toHaveBeenCalled();
    expect(temporaryLock.start).not.toHaveBeenCalled();
  });

  it('locks the pair on the wrong password that reaches the limit', async () => {
    attempts.begin.mockResolvedValue({ lockedUntil: null, isLast: true, isOverLimit: false });
    verify.mockResolvedValue(false);
    const lock = { lockedUntil: LOCK_END, isStarter: true };
    temporaryLock.start.mockResolvedValue(lock);

    await expect(codeOf('wrong')).resolves.toEqual(new Error('locked'));
    expect(temporaryLock.start).toHaveBeenCalledWith({
      email: user.email,
      emailHash: EMAIL_HASH,
      ip: IP,
      userId: user.id,
      audit,
    });
    expect(temporaryLock.toError).toHaveBeenCalledWith(lock);
  });

  it('checks nothing while the pair is locked', async () => {
    attempts.begin.mockResolvedValue({ lockedUntil: LOCK_END, isLast: false, isOverLimit: false });

    await expect(codeOf('right')).resolves.toBe(EApiErrorCode.LoginLocked);
    expect(verify).not.toHaveBeenCalled();
  });
});
