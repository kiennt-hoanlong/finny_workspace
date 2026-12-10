import { APP_PATHS } from '@/constants';

export const LOGIN_PATH = '/login';
export const AFTER_LOGIN_PATH = APP_PATHS.overview;
export const CHANGE_PASSWORD_PATH = '/change-password';

export const LOGIN_REASON_PARAM = 'reason';
export const LOGIN_REASON_SESSION_ENDED = 'session-ended';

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
