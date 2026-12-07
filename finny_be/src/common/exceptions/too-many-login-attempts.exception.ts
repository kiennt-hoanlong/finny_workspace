import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from './app.exception';

export class TooManyLoginAttemptsException extends AppException {
  constructor(retryAfterSeconds: number) {
    const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
    super(
      HttpStatus.TOO_MANY_REQUESTS,
      EApiErrorCode.LoginLocked,
      `Too many failed login attempts. Please try again in ${minutes} minute${minutes > 1 ? 's' : ''}.`,
      retryAfterSeconds,
    );
  }
}
