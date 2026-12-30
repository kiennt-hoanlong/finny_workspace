import { countCharacters, EApiErrorCode, IApiFieldError } from '@finny/shared';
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

/** A text the form cannot do without: left blank (MSG-CHUNG-14), or longer than its box takes (21). */
export const findRequiredTextErrors = (
  field: string,
  text: string | undefined,
  maxLength: number,
): IApiFieldError[] => {
  const length = countCharacters(text?.trim() ?? '');
  if (length === 0) {
    return [fieldError(field, EApiErrorCode.FieldRequired)];
  }
  return length > maxLength
    ? [fieldError(field, EApiErrorCode.FieldTooLong, [String(maxLength)])]
    : [];
};

/** The one text a request cannot do without, trimmed: the same refusals, on their own. */
export const requireText = (field: string, text: string | undefined, maxLength: number): string => {
  const errors = findRequiredTextErrors(field, text, maxLength);
  if (errors.length > 0 || text === undefined) {
    throw fieldsRejected(errors);
  }
  return text.trim();
};

/** A text the request may leave out: refused only when longer than its box takes (MSG-CHUNG-21). */
export const limitText = (field: string, text: string | null, maxLength: number): string | null => {
  if (text !== null && countCharacters(text) > maxLength) {
    throw fieldsRejected([fieldError(field, EApiErrorCode.FieldTooLong, [String(maxLength)])]);
  }
  return text;
};
