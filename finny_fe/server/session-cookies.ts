import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_FALLBACK_TTL,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_FALLBACK_TTL,
} from '@/features/auth/config';

import { env } from './env';

import type { ITokenPair } from '@/features/auth/types';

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

/** Seconds until a JWT's `exp` (read without verifying: the backend verifies on every call). */
const getSecondsUntilExpiry = (token: string, fallback: number): number => {
  try {
    const [, payload = ''] = token.split('.');
    const claims: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof claims === 'object' && claims !== null && 'exp' in claims) {
      const { exp } = claims;
      if (typeof exp === 'number') return Math.max(Math.floor(exp - Date.now() / 1000), 1);
    }
  } catch {
    // Not a readable JWT: use the fallback.
  }
  return fallback;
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

/** Expired cookies that make the browser drop the session. */
export const composeClearedAuthCookies = (): IAuthCookie[] => [
  composeCookie(ACCESS_TOKEN_COOKIE, '', 0),
  composeCookie(REFRESH_TOKEN_COOKIE, '', 0),
];
