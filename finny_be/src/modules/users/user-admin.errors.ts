import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { uniqueViolationFields } from '../../database/prisma-errors';

const conflict = (code: EApiErrorCode, message: string): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message);

/** The refusals of user administration, one per business rule (FIN-01 UC 4.4 and 4.5). */
export const userRefusal = {
  emailTaken: () => conflict(EApiErrorCode.EmailTaken, 'Email already in use'),
  changed: () =>
    conflict(EApiErrorCode.UserChanged, 'Someone else changed this user. Reload the page.'),
  defaultCompanyNotAllowed: () =>
    conflict(
      EApiErrorCode.DefaultCompanyNotAllowed,
      'The default company must be an active company the user holds a role at',
    ),
  emailChangeForbidden: () =>
    new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.EmailChangeForbidden,
      'The email of a director, chief accountant or accountant only changes by a signed document',
    ),
  onSelf: () => conflict(EApiErrorCode.CannotActOnSelf, 'Not on your own account'),
  locked: () => conflict(EApiErrorCode.UserLocked, 'The account is locked'),
  notLocked: () => conflict(EApiErrorCode.UserNotLocked, 'The account is not locked'),
  notTemporarilyLocked: () =>
    conflict(EApiErrorCode.UserNotTempLocked, 'The account is not temporarily locked'),
  emergencyLocked: () =>
    conflict(
      EApiErrorCode.UserEmergencyLocked,
      'The account was locked in an emergency: only a signed document of a CEO unlocks it',
    ),
  resigned: () => conflict(EApiErrorCode.UserResigned, 'The owner of the account has resigned'),
  lastHolder: () =>
    conflict(
      EApiErrorCode.LastHolder,
      'The user is the last active administrator or director of a company',
    ),
  emergencyLockNotAllowed: () =>
    new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.EmergencyLockNotAllowed,
      'Only an active director may lock an administrator in an emergency',
    ),
} as const;

// What Prisma names for the unique index of `users.email`: the field, or the constraint itself.
const EMAIL_UNIQUE_TARGETS: ReadonlySet<string> = new Set(['email', 'users_email_key']);

/**
 * Runs a save that writes an email. The unique index on the email decides, so two requests for one
 * address cannot both succeed: the one it refuses answers EMAIL_TAKEN. Any other unique violation
 * of the transaction is passed on as it is.
 */
export const orEmailTaken = async <T>(save: () => Promise<T>): Promise<T> => {
  try {
    return await save();
  } catch (error) {
    if (uniqueViolationFields(error).some((field) => EMAIL_UNIQUE_TARGETS.has(field))) {
      throw userRefusal.emailTaken();
    }
    throw error;
  }
};
