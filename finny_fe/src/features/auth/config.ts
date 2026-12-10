import { APP_PATHS } from '@/constants';

export const LOGIN_PATH = '/login';
export const AFTER_LOGIN_PATH = APP_PATHS.overview;
export const CHANGE_PASSWORD_PATH = '/change-password';
export const PROFILE_PATH = '/profile';

export const LOGIN_REASON_PARAM = 'reason';
export const LOGIN_REASON_SESSION_ENDED = 'session-ended';
export const LOGIN_REASON_PASSWORD_CHANGED = 'password-changed';

/** Only same-origin relative paths are allowed as a post-login target (prevents open redirects). */
export const getSafeRedirectPath = (value: unknown, fallback: string): string => {
  if (typeof value !== 'string') return fallback;
  const isRelativePath =
    value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\');
  return isRelativePath ? value : fallback;
};

export const composeLoginPath = (next: string, reason?: string): string => {
  const query = new URLSearchParams(reason ? { [LOGIN_REASON_PARAM]: reason, next } : { next });
  return `${LOGIN_PATH}?${query.toString()}`;
};

/** Where a changed password leads: the login page, which says to log in with the new one. */
export const PASSWORD_CHANGED_LOGIN_PATH = `${LOGIN_PATH}?${new URLSearchParams({
  [LOGIN_REASON_PARAM]: LOGIN_REASON_PASSWORD_CHANGED,
}).toString()}`;
