import { EApiErrorCode } from '@finny/shared';

import { isApiError } from '@/lib';

import type { ILoginErrorText, TLoginErrorKey } from './types';

const MS_PER_SECOND = 1000;

const LOGIN_ERROR_BY_CODE: Partial<Record<EApiErrorCode, TLoginErrorKey>> = {
  [EApiErrorCode.InvalidCredentials]: 'auth.invalidCredentials',
  // A 401 without a code: a proxy in between answered for the backend.
  [EApiErrorCode.Unauthenticated]: 'auth.invalidCredentials',
  [EApiErrorCode.LoginLockStarted]: 'auth.lockStarted',
  [EApiErrorCode.LoginLocked]: 'auth.locked',
  [EApiErrorCode.AccountLocked]: 'auth.accountLocked',
  [EApiErrorCode.AccountLockedAdministrator]: 'auth.accountLockedAdministrator',
  [EApiErrorCode.TemporaryPasswordExpired]: 'auth.temporaryPasswordExpired',
  [EApiErrorCode.TemporaryPasswordExpiredAdministrator]:
    'auth.temporaryPasswordExpiredAdministrator',
  [EApiErrorCode.RateLimited]: 'auth.rateLimited',
};

const LOCK_CODES: EApiErrorCode[] = [EApiErrorCode.LoginLockStarted, EApiErrorCode.LoginLocked];

/**
 * What to tell the visitor about a refused login, chosen by the error code. `attemptedAt` is
 * when the attempt was sent (ms): a temporary lock ends `retryAfterSeconds` after it.
 */
export const getLoginErrorText = (error: unknown, attemptedAt: number): ILoginErrorText => {
  // Not an answer from the server at all: the network or this app's server is down.
  if (!isApiError(error)) return { key: 'auth.unavailable' };
  const key = LOGIN_ERROR_BY_CODE[error.code] ?? 'auth.unavailable';
  if (!LOCK_CODES.includes(error.code)) return { key };
  // A lock that does not say when it ends cannot be written as "locked until".
  if (error.retryAfterSeconds === undefined) return { key: 'auth.rateLimited' };
  return {
    key,
    lockedUntil: new Date(attemptedAt + error.retryAfterSeconds * MS_PER_SECOND),
  };
};
