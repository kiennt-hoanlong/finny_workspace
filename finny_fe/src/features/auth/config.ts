/**
 * Auth contract. The backend speaks `Authorization: Bearer` and returns tokens in the JSON body.
 * This app's server (`server/`) keeps the tokens in httpOnly cookies (never readable by client JS)
 * and attaches them as a Bearer header when it calls the backend.
 */
export const ACCESS_TOKEN_COOKIE = 'access_token';
export const REFRESH_TOKEN_COOKIE = 'refresh_token';

/** Fallback cookie lifetimes (seconds) when a token has no readable `exp` claim. */
export const ACCESS_TOKEN_FALLBACK_TTL = 15 * 60;
export const REFRESH_TOKEN_FALLBACK_TTL = 7 * 24 * 60 * 60;

/** Backend paths (relative to API_URL). */
export const AUTH_ENDPOINTS = {
  login: '/auth/login',
  refresh: '/auth/refresh',
  logout: '/auth/logout',
  me: '/auth/me',
} as const;

/** Same-origin endpoints of this app's server the browser calls for the session lifecycle. */
export const BFF_AUTH_ENDPOINTS = {
  login: '/api/auth/login',
  refresh: '/api/auth/refresh',
  logout: '/api/auth/logout',
} as const;

/** Same-origin pass-through to the backend: the browser calls `${BACKEND_PROXY_PATH}/<path>`. */
export const BACKEND_PROXY_PATH = '/api/backend';

export const LOGIN_PATH = '/login';
export const AFTER_LOGIN_PATH = '/products';

/** Only same-origin relative paths are allowed as a post-login target (prevents open redirects). */
export const getSafeRedirectPath = (value: unknown, fallback: string): string => {
  if (typeof value !== 'string') return fallback;
  const isRelativePath =
    value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\');
  return isRelativePath ? value : fallback;
};
