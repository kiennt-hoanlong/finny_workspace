import { EApiErrorCode, IApiErrorDetail, IApiFieldError } from '@finny/shared';
import { HttpException, HttpStatus } from '@nestjs/common';

/** What an error body carries besides its code and message. */
export interface IAppExceptionDetails {
  /** For a 429: how long the client has to wait. Also sent as `Retry-After`. */
  retryAfterSeconds?: number;
  /** For `FIELDS_REJECTED`: every field that breaks a business rule. */
  fieldErrors?: IApiFieldError[];
  /** What the message of the refusal quotes, in the order shown. */
  mentions?: string[];
  /** Everything that is wrong, all at once, for the codes whose comment says so. */
  details?: IApiErrorDetail[];
}

/**
 * An error that names the business rule it breaks. Throw it when a client has to tell the case
 * apart from others with the same status. For the rest, Nest's own exceptions are enough: the
 * exception filter derives their code from the status.
 */
export class AppException extends HttpException {
  readonly retryAfterSeconds?: number;

  readonly fieldErrors?: IApiFieldError[];

  readonly mentions?: string[];

  readonly details?: IApiErrorDetail[];

  constructor(
    status: HttpStatus,
    readonly code: EApiErrorCode,
    message: string,
    { retryAfterSeconds, fieldErrors, mentions, details }: IAppExceptionDetails = {},
  ) {
    super(message, status);
    this.retryAfterSeconds = retryAfterSeconds;
    this.fieldErrors = fieldErrors;
    this.mentions = mentions;
    this.details = details;
  }
}
