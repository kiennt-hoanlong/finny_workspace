import { LARK_LINK_PATH, LARK_LINK_RETURN_PATH, LARK_OPEN_PATH, LOGIN_PATH } from '@finny/shared';
import { matchPath } from 'react-router';

import { APP_PATHS } from '@/constants';

import type { TAuthUser } from './types';

export { LOGIN_PATH };
export const AFTER_LOGIN_PATH = APP_PATHS.overview;
export const CHANGE_PASSWORD_PATH = '/change-password';
export const PROFILE_PATH = '/profile';

export const LOGIN_REASON_PARAM = 'reason';
export const LOGIN_REASON_SESSION_ENDED = 'session-ended';
/** The session ended because the user was given a role or lost one: 6a has a sentence for it. */
export const LOGIN_REASON_ROLE_CHANGED = 'role-changed';
export const LOGIN_REASON_PASSWORD_CHANGED = 'password-changed';

/**
 * The script of Lark that lets a page opened inside Lark ask who has it open. Loaded inside Lark
 * only, at the version the flow was tried with.
 */
export const LARK_SDK_URL =
  'https://lf-package-sg.larksuitecdn.com/obj/lark-static-sgsaas/lark/op/h5-js-sdk-1.5.44.js';
/** FIN-04 UC-04 A2: without an answer of Lark in this time the login screen shows. */
export const LARK_CODE_TIMEOUT_MS = 10_000;
/**
 * The one address Lark is asked at. Lark answers only a page whose path is, letter for letter, in
 * the "Redirect URL" list of the app, and no list holds the address of every record.
 */
export const LARK_ASK_PATH = '/';
/** In the storage of the tab: who has it open in Lark was asked about. */
export const LARK_VISIT_KEY = 'finny.lark-visit';
/** Between the tabs of Finny inside Lark: a new one opened. */
export const LARK_TABS_CHANNEL = 'finny.lark-tabs';

/** How long opening a page waits for the answer on its session; without one the page opens. */
export const SESSION_CHECK_TIMEOUT_MS = 3000;
/** While only the search of a page changes, its session is asked about once in this time. */
export const SEARCH_CHECK_INTERVAL_MS = 5000;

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

/**
 * The pages open to a user without a role at any company (FIN-01 UC 4.1, 5b): the profile, the
 * change of password, which opens over it, the link to their Lark account (FIN-04 UC-03) and the
 * page a button of a Lark message opens, which tells them they may not see its record (E7).
 * Every other address is closed to them.
 */
export const isOpenWithoutCompany = (pathname: string): boolean =>
  [
    PROFILE_PATH,
    CHANGE_PASSWORD_PATH,
    LARK_LINK_PATH,
    LARK_LINK_RETURN_PATH,
    `${LARK_OPEN_PATH}/:id`,
  ].some((path) => matchPath(path, pathname) !== null);

/** Whether the user only has their profile: they resigned everywhere (5c), or hold no role (5b). */
export const isKeptToProfile = ({
  activeCompany,
  hasResigned,
}: Pick<TAuthUser, 'activeCompany' | 'hasResigned'>): boolean =>
  hasResigned || activeCompany === null;

export const composeLoginPath = (next: string, reason?: string): string => {
  const query = new URLSearchParams(reason ? { [LOGIN_REASON_PARAM]: reason, next } : { next });
  return `${LOGIN_PATH}?${query.toString()}`;
};

/** Where a changed password leads: the login page, which says to log in with the new one. */
export const PASSWORD_CHANGED_LOGIN_PATH = `${LOGIN_PATH}?${new URLSearchParams({
  [LOGIN_REASON_PARAM]: LOGIN_REASON_PASSWORD_CHANGED,
}).toString()}`;
