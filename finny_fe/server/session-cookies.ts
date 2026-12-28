import { env } from './env';

import type { ITokenPair } from '@finny/shared';

/** Cookies holding the tokens. Only this server reads them: they are httpOnly. */
export const ACCESS_TOKEN_COOKIE = 'access_token';
export const REFRESH_TOKEN_COOKIE = 'refresh_token';

/** Cookie lifetimes (seconds) used when a token's `exp` cannot be read. */
const ACCESS_TOKEN_FALLBACK_TTL = 15 * 60;
const REFRESH_TOKEN_FALLBACK_TTL = 7 * 24 * 60 * 60;

export interface IAuthCookie {
  name: string;
  value: string;
  options: {
    httpOnly: true;
    secure: boolean;
    sameSite: 'lax';
    path: '/';
    maxAge: number;
  };
}

/** One claim of a JWT, read without verifying: the backend verifies on every call. */
const readClaim = (token: string, name: string): unknown => {
  try {
    const [, payload = ''] = token.split('.');
    const claims: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof claims === 'object' && claims !== null
      ? (claims as Record<string, unknown>)[name]
      : undefined;
  } catch {
    // Not a readable JWT: it claims nothing.
    return undefined;
  }
};

/** Seconds until a JWT's `exp`. */
const getSecondsUntilExpiry = (token: string, fallback: number): number => {
  const exp = readClaim(token, 'exp');
  return typeof exp === 'number' ? Math.max(Math.floor(exp - Date.now() / 1000), 1) : fallback;
};

/** The user a token was given to; `null` without a token, or when it does not say. */
export const readTokenUserId = (token: string | undefined): string | null => {
  const userId = token ? readClaim(token, 'sub') : undefined;
  return typeof userId === 'string' ? userId : null;
};

const composeCookie = (name: string, value: string, maxAge: number): IAuthCookie => ({
  name,
  value,
  options: {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  },
});

/**
 * Cookies carrying the tokens. The access cookie's Max-Age equals the token lifetime, so a
 * missing access cookie with a refresh cookie means "expired" (the API then answers 401).
 */
export const composeAuthCookies = ({ accessToken, refreshToken }: ITokenPair): IAuthCookie[] => [
  composeCookie(
    ACCESS_TOKEN_COOKIE,
    accessToken,
    getSecondsUntilExpiry(accessToken, ACCESS_TOKEN_FALLBACK_TTL),
  ),
  composeCookie(
    REFRESH_TOKEN_COOKIE,
    refreshToken,
    getSecondsUntilExpiry(refreshToken, REFRESH_TOKEN_FALLBACK_TTL),
  ),
];

/**
 * Drops the access token alone, for a session ended by a change of roles. Its refresh token opens
 * nothing any more: it stays so that the backend can tell the other tabs of this browser why. It
 * goes when it expires, or at the next login or logout.
 */
export const composeRoleChangeCookies = (): IAuthCookie[] => [
  composeCookie(ACCESS_TOKEN_COOKIE, '', 0),
];

/** Expired cookies that make the browser drop the session. */
export const composeClearedAuthCookies = (): IAuthCookie[] => [
  composeCookie(ACCESS_TOKEN_COOKIE, '', 0),
  composeCookie(REFRESH_TOKEN_COOKIE, '', 0),
];
