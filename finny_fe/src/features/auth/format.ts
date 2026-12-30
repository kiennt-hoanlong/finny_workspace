import { EApiErrorCode } from '@finny/shared';

import { getErrorTextKey, getErrorTextWithCode, hasErrorCode, isApiError } from '@/lib';

import type { IWorkingCompany } from '@finny/shared';

import type {
  IChangePasswordErrorText,
  ILockText,
  ILoginErrorText,
  IPasswordConfirmationErrorText,
  IPasswordFieldRefusal,
  TLoginErrorKey,
} from './types';

const MS_PER_SECOND = 1000;

const LOGIN_ERROR_BY_CODE: Partial<Record<EApiErrorCode, TLoginErrorKey>> = {
  [EApiErrorCode.InvalidCredentials]: 'auth.invalidCredentials',
  // A 401 without a code: a proxy in between answered for the backend.
  [EApiErrorCode.Unauthenticated]: 'auth.invalidCredentials',
  [EApiErrorCode.LoginLockStarted]: 'auth.lockStarted',
  [EApiErrorCode.LoginLocked]: 'auth.locked',
  [EApiErrorCode.AccountLocked]: 'auth.accountLocked',
  [EApiErrorCode.AccountLockedAdministrator]: 'auth.accountLockedAdministrator',
  [EApiErrorCode.AccountLockedResigned]: 'auth.accountLockedResigned',
  [EApiErrorCode.TemporaryPasswordExpired]: 'auth.temporaryPasswordExpired',
  [EApiErrorCode.TemporaryPasswordExpiredAdministrator]:
    'auth.temporaryPasswordExpiredAdministrator',
  [EApiErrorCode.RateLimited]: 'auth.rateLimited',
};

const LOCK_CODES: EApiErrorCode[] = [EApiErrorCode.LoginLockStarted, EApiErrorCode.LoginLocked];

/**
 * What to say about the temporary lock an attempt ran into, at login or where a signed-in user types
 * their password again: the wrong password that started it names how many there were (3b), a later
 * try only when it ends (3c). It ends `retryAfterSeconds` after `attemptedAt`, the time the attempt
 * was sent (ms). `null` for any other failure, and for a lock that does not say when it ends.
 */
const getLockText = (error: unknown, attemptedAt: number): ILockText | null => {
  if (!hasErrorCode(error, ...LOCK_CODES) || error.retryAfterSeconds === undefined) return null;
  const lockedUntil = new Date(attemptedAt + error.retryAfterSeconds * MS_PER_SECOND);
  const { code, failedAttempts } = error;
  // Without the number, the message of a later try still says the end.
  if (code !== EApiErrorCode.LoginLockStarted || failedAttempts === undefined) {
    return { key: 'auth.locked', lockedUntil };
  }
  return { key: 'auth.lockStarted', lockedUntil, failedAttempts };
};

/** What to tell the visitor about a refused login, chosen by the error code. */
export const getLoginErrorText = (error: unknown, attemptedAt: number): ILoginErrorText => {
  // Not an answer from the server at all: the network or this app's server is down.
  if (!isApiError(error)) return { key: 'auth.unavailable' };
  const key = LOGIN_ERROR_BY_CODE[error.code] ?? 'auth.unavailable';
  if (!LOCK_CODES.includes(error.code)) return { key };
  // A lock that does not say when it ends cannot be written as "locked until".
  return getLockText(error, attemptedAt) ?? { key: 'auth.rateLimited' };
};

/** The refusals that are about the password typed again, not about the action itself. */
export const PASSWORD_REFUSAL_CODES: EApiErrorCode[] = [
  EApiErrorCode.PasswordConfirmationWrong,
  ...LOCK_CODES,
];

/** Whether a failure is about the password typed again: another one, or a later try, may pass. */
export const isPasswordRefusal = (error: unknown): boolean =>
  hasErrorCode(error, ...PASSWORD_REFUSAL_CODES, EApiErrorCode.PasswordConfirmationRequired);

/** What the dialog that asks for the password again says about a refusal (FIN-01 UC 4.2, 2f). */
export const getPasswordConfirmationErrorText = (
  error: unknown,
  attemptedAt: number,
): IPasswordConfirmationErrorText => {
  if (hasErrorCode(error, EApiErrorCode.PasswordConfirmationWrong)) {
    return { key: 'auth.confirmPassword.wrong' };
  }
  return getLockText(error, attemptedAt) ?? { key: getErrorTextKey(error) };
};

const PASSWORD_FIELD_REFUSALS: Partial<Record<EApiErrorCode, IPasswordFieldRefusal>> = {
  [EApiErrorCode.CurrentPasswordWrong]: {
    field: 'currentPassword',
    key: 'auth.changePassword.currentWrong',
  },
  [EApiErrorCode.NewPasswordSameAsCurrent]: {
    field: 'newPassword',
    key: 'auth.changePassword.sameAsCurrent',
  },
  [EApiErrorCode.ValidationFailed]: { field: 'newPassword', key: 'auth.changePassword.policy' },
};

/** The refusal of a changed password that is about one box (FIN-01 UC 4.2, 2a, 2b and 2d). */
export const getPasswordFieldRefusal = (error: unknown): IPasswordFieldRefusal | null =>
  (isApiError(error) ? PASSWORD_FIELD_REFUSALS[error.code] : null) ?? null;

/**
 * What the change of password says about any other failure: the lock (2a), or the common sentence,
 * with the code to look it up by when the failure was not expected (NFR 14).
 */
export const getChangePasswordErrorText = (
  error: unknown,
  attemptedAt: number,
): IChangePasswordErrorText => {
  const lockText = getLockText(error, attemptedAt);
  return lockText ?? getErrorTextWithCode(error);
};

export const formatCompanyLabel = ({ code, name }: IWorkingCompany): string => `${code} · ${name}`;

/** The name a sentence gives a company: its short name, else its name (FIN-01 Bảng 4.6). */
export const getCompanyShortName = ({
  shortName,
  name,
}: Pick<IWorkingCompany, 'shortName' | 'name'>): string => shortName ?? name;

/**
 * One name for a company the APIs name differently, by its short name or in full: the one of the
 * companies the user works at, else the name the API gives.
 */
export const findCompanyName = (
  { id, name }: Pick<IWorkingCompany, 'id' | 'name'>,
  companies: IWorkingCompany[],
): string => {
  const known = companies.find((company) => company.id === id);
  return known ? getCompanyShortName(known) : name;
};

/** A company in the header switcher (Figma 736:361822): `HL · Hoàn Long`. */
export const formatCompanyShortLabel = (company: IWorkingCompany): string =>
  `${company.code} · ${getCompanyShortName(company)}`;
