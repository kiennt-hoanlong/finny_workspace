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
  /** FIN-04: a page opened inside Lark; see `BFF_AUTH_ENDPOINTS.larkOpen`. */
  larkOpen: '/auth/lark/open',
  /** FIN-04: the app of Finny on Lark, which such a page names to Lark. Open to anyone. */
  larkApp: '/auth/lark/app',
  access: '/auth/access',
} as const;

export const PROFILE_ENDPOINTS = {
  profile: '/me/profile',
  sessions: '/me/sessions',
  approverStatus: '/me/approver-status',
  payrollRequests: '/me/payroll-requests',
  payrollDocuments: '/me/payroll-documents',
} as const;

/** Same-origin endpoints of this app's server the browser calls for the session lifecycle. */
export const BFF_AUTH_ENDPOINTS = {
  login: '/api/auth/login',
  refresh: '/api/auth/refresh',
  logout: '/api/auth/logout',
  changePassword: '/api/auth/change-password',
  /** FIN-04 UC-04: the page opened inside Lark; the answer may open or end a session. */
  larkOpen: '/api/auth/lark/open',
} as const;

/**
 * Sent with the upload of a file that belongs to the caller, not to a company (the bank document of
 * their own record): someone with no role anywhere has no working company to name, and a page of
 * another site cannot add this header to a form any more than that one.
 */
export const OWN_UPLOAD_HEADER = 'x-own-upload';

/** Same-origin pass-through to the backend: the browser calls `${BACKEND_PROXY_PATH}/<path>`. */
export const BACKEND_PROXY_PATH = '/api/backend';
