import { EApiErrorCode } from '@finny/shared';
import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * An error that names the business rule it breaks. Throw it when a client has to tell the case
 * apart from others with the same status. For the rest, Nest's own exceptions are enough: the
 * exception filter derives their code from the status.
 */
export class AppException extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: EApiErrorCode,
    message: string,
    /** For a 429: how long the client has to wait. Also sent as `Retry-After`. */
    readonly retryAfterSeconds?: number,
  ) {
    super(message, status);
  }
}
