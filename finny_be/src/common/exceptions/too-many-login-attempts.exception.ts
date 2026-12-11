import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from './app.exception';

type TLockCode = typeof EApiErrorCode.LoginLocked | typeof EApiErrorCode.LoginLockStarted;

/**
 * The pair of email and IP address is locked until `lockedUntil` (FIN-01 QT-05). The try that
 * starts the lock also says how many wrong passwords did it, for the message of UC 4.1 step 3b.
 */
export class TooManyLoginAttemptsException extends AppException {
  constructor(
    code: TLockCode,
    lockedUntil: Date,
    readonly failedAttempts?: number,
  ) {
    const seconds = Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 1000));
    super(
      HttpStatus.TOO_MANY_REQUESTS,
      code,
      'Too many failed login attempts. Please try again later.',
      { retryAfterSeconds: seconds },
    );
  }
}
