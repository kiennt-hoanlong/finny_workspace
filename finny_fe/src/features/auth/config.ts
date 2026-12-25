import { LOGIN_PATH } from '@finny/shared';

import { APP_PATHS } from '@/constants';

import type { TAuthUser } from './types';

export { LOGIN_PATH };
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

/**
 * Where a signed-in user lands: "Hồ sơ của tôi" for someone who resigned everywhere, on a temporary
 * password or not (FIN-01 UC 4.1, 5c); the change-password page while the password is temporary;
 * the profile again without a working company, since no other page is open to them (5b); otherwise
 * the page asked for.
 */
export const getLandingPath = (
  user: Pick<TAuthUser, 'mustChangePassword' | 'activeCompany' | 'hasResigned'>,
  redirectTo: unknown,
  fallback: string,
): string => {
  if (user.hasResigned) return PROFILE_PATH;
  if (user.mustChangePassword) return CHANGE_PASSWORD_PATH;
  if (user.activeCompany === null) return PROFILE_PATH;
  return getSafeRedirectPath(redirectTo, fallback);
};

export const composeLoginPath = (next: string, reason?: string): string => {
  const query = new URLSearchParams(reason ? { [LOGIN_REASON_PARAM]: reason, next } : { next });
  return `${LOGIN_PATH}?${query.toString()}`;
};

/** Where a changed password leads: the login page, which says to log in with the new one. */
export const PASSWORD_CHANGED_LOGIN_PATH = `${LOGIN_PATH}?${new URLSearchParams({
  [LOGIN_REASON_PARAM]: LOGIN_REASON_PASSWORD_CHANGED,
}).toString()}`;
