import { EApiErrorCode } from '@finny/shared';

import { getErrorTextKey, hasErrorCode, isApiError } from '@/lib';

import type { IWorkingCompany } from '@finny/shared';

import type {
  IChangePasswordErrorText,
  ILoginErrorText,
  IPasswordConfirmationErrorText,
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
 * When the temporary lock an attempt ran into ends: `retryAfterSeconds` after `attemptedAt`, the
 * time the attempt was sent (ms). `null` for any other failure, and for a lock that does not say
 * when it ends.
 */
const getLockedUntil = (error: unknown, attemptedAt: number): Date | null => {
  if (!hasErrorCode(error, ...LOCK_CODES) || error.retryAfterSeconds === undefined) return null;
  return new Date(attemptedAt + error.retryAfterSeconds * MS_PER_SECOND);
};

/** What to tell the visitor about a refused login, chosen by the error code. */
export const getLoginErrorText = (error: unknown, attemptedAt: number): ILoginErrorText => {
  // Not an answer from the server at all: the network or this app's server is down.
  if (!isApiError(error)) return { key: 'auth.unavailable' };
  const key = LOGIN_ERROR_BY_CODE[error.code] ?? 'auth.unavailable';
  if (!LOCK_CODES.includes(error.code)) return { key };
  const lockedUntil = getLockedUntil(error, attemptedAt);
  // A lock that does not say when it ends cannot be written as "locked until".
  if (!lockedUntil) return { key: 'auth.rateLimited' };
  const { failedAttempts } = error;
  if (error.code !== EApiErrorCode.LoginLockStarted) return { key, lockedUntil };
  // 3b names the number of wrong passwords; without it, the message of 3c still says the end.
  return failedAttempts === undefined
    ? { key: 'auth.locked', lockedUntil }
    : { key, lockedUntil, failedAttempts };
};

/** What the dialog that asks for the password again says about a refusal (FIN-01 UC 4.2, 2f). */
export const getPasswordConfirmationErrorText = (
  error: unknown,
  attemptedAt: number,
): IPasswordConfirmationErrorText => {
  if (hasErrorCode(error, EApiErrorCode.PasswordConfirmationWrong)) {
    return { key: 'auth.confirmPassword.wrong' };
  }
  const lockedUntil = getLockedUntil(error, attemptedAt);
  return lockedUntil ? { key: 'auth.locked', lockedUntil } : { key: getErrorTextKey(error) };
};

const CHANGE_PASSWORD_ERROR_BY_CODE: Partial<
  Record<EApiErrorCode, IChangePasswordErrorText['key']>
> = {
  [EApiErrorCode.CurrentPasswordWrong]: 'auth.changePassword.currentWrong',
  [EApiErrorCode.NewPasswordSameAsCurrent]: 'auth.changePassword.sameAsCurrent',
  [EApiErrorCode.ValidationFailed]: 'auth.changePassword.policy',
};

/** What the change-password form says about a refusal of the server (FIN-01 UC 4.2, 2a to 2d). */
export const getChangePasswordErrorText = (
  error: unknown,
  attemptedAt: number,
): IChangePasswordErrorText => {
  const lockedUntil = getLockedUntil(error, attemptedAt);
  if (lockedUntil) return { key: 'auth.locked', lockedUntil };
  const key = isApiError(error) ? CHANGE_PASSWORD_ERROR_BY_CODE[error.code] : undefined;
  return { key: key ?? getErrorTextKey(error) };
};

export const formatCompanyLabel = ({ code, name }: IWorkingCompany): string => `${code} · ${name}`;

/** The name a sentence gives a company: its short name, else its name (FIN-01 Bảng 4.6). */
export const getCompanyShortName = ({
  shortName,
  name,
}: Pick<IWorkingCompany, 'shortName' | 'name'>): string => shortName ?? name;

/** A company in the header switcher (Figma 736:361822): `HL · Hoàn Long`. */
export const formatCompanyShortLabel = (company: IWorkingCompany): string =>
  `${company.code} · ${getCompanyShortName(company)}`;
