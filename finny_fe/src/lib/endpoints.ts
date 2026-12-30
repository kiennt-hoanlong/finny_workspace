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
} as const;

/**
 * Sent with the upload of a file that belongs to the caller, not to a company (the bank document of
 * their own record): someone with no role anywhere has no working company to name, and a page of
 * another site cannot add this header to a form any more than that one.
 */
export const OWN_UPLOAD_HEADER = 'x-own-upload';

/** Uploads for the caller's own record: taken from someone with no working company too. */
export const OWN_UPLOAD_PATHS: readonly string[] = [PROFILE_ENDPOINTS.payrollDocuments];

/**
 * The backend paths that take a file, as a `multipart/form-data` body; every other write is JSON.
 * The server answers 415 to a form sent anywhere else. MSW, which stands in for it in the tests of
 * the web, takes them all: `vitest.setup.ts` holds each form a test sends against this list.
 */
export const FILE_UPLOAD_PATHS: readonly string[] = [
  '/journal-entries/attachments/upload',
  '/fiscal-years/attachments/upload',
  '/cash-sources/attachments/upload',
  '/companies/attachments/upload',
  '/partners/attachments/upload',
  '/approvals/attachments/upload',
  '/payroll-imports',
  '/accounting-regulations/attachments/upload',
  '/balance-reconciliation/attachments/upload',
  '/entry-imports/checks',
];

/** Same-origin pass-through to the backend: the browser calls `${BACKEND_PROXY_PATH}/<path>`. */
export const BACKEND_PROXY_PATH = '/api/backend';
