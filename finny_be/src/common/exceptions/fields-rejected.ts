import { EApiErrorCode, IApiFieldError } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from './app.exception';

/** One refusal for every field of a form that breaks a business rule, all listed at once. */
export const fieldsRejected = (fieldErrors: IApiFieldError[]): AppException =>
  new AppException(
    HttpStatus.BAD_REQUEST,
    EApiErrorCode.FieldsRejected,
    `Rejected fields: ${fieldErrors.map(({ field, code }) => `${field} (${code})`).join(', ')}`,
    { fieldErrors },
  );

/** A rejected field, quoting what its message names. */
export const fieldError = (
  field: string,
  code: EApiErrorCode,
  mentions: string[] = [],
): IApiFieldError => ({ field, code, mentions });
