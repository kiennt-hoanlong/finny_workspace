/**
 * Paths shared by the browser code and this app's own server (`server/`).
 *
 * The backend speaks `Authorization: Bearer` and returns tokens in the JSON body. The server
 * keeps the tokens in httpOnly cookies (never readable by client JS) and attaches them as a
 * Bearer header when it calls the backend, so the browser only ever calls the paths below.
 */

/** Backend paths (relative to API_URL). */
export const AUTH_ENDPOINTS = {
  login: '/auth/login',
  refresh: '/auth/refresh',
  logout: '/auth/logout',
  changePassword: '/auth/change-password',
  me: '/auth/me',
  companies: '/auth/companies',
  activeCompany: '/auth/active-company',
  /** Whether the session still stands: 204, or the refusal any request would get. */
  session: '/auth/session',
} as const;

export const PROFILE_ENDPOINTS = {
  profile: '/me/profile',
  sessions: '/me/sessions',
} as const;

/** Same-origin endpoints of this app's server the browser calls for the session lifecycle. */
export const BFF_AUTH_ENDPOINTS = {
  login: '/api/auth/login',
  refresh: '/api/auth/refresh',
  logout: '/api/auth/logout',
  changePassword: '/api/auth/change-password',
} as const;

/** Same-origin pass-through to the backend: the browser calls `${BACKEND_PROXY_PATH}/<path>`. */
export const BACKEND_PROXY_PATH = '/api/backend';
