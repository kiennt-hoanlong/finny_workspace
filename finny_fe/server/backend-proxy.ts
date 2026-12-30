import {
  CONFIRM_PASSWORD_HEADER,
  decodeConfirmPassword,
  EApiErrorCode,
  IDEMPOTENCY_KEY_HEADER,
  IDEMPOTENCY_KEY_MAX_LENGTH,
  LOGIN_PASSWORD_MAX_LENGTH,
  PARTNER_IMPORT_MAX_BODY_BYTES,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { bodyLimit } from 'hono/body-limit';
import { getCookie } from 'hono/cookie';
import { z } from 'zod';

import {
  AUTH_ENDPOINTS,
  BACKEND_PROXY_PATH,
  OWN_UPLOAD_HEADER,
  PROFILE_ENDPOINTS,
} from '@/lib/endpoints';

import {
  isJsonRequest,
  isMultipartRequest,
  NOT_JSON_MESSAGE,
  readRequestOrigin,
  relayResponse,
  requestBackend,
} from './backend-request';
import { env } from './env';
import { respondWithError } from './request-context';
import { ACCESS_TOKEN_COOKIE } from './session-cookies';

import type { TAppContext } from './request-context';

/** Re-encodes every segment, so the allow-list below sees what the backend will see. */
const normalisePath = (pathname: string): string | null => {
  try {
    return pathname
      .split('/')
      .map((segment) => encodeURIComponent(decodeURIComponent(segment)))
      .join('/');
  } catch {
    return null;
  }
};

/** The routes under /auth the browser may call through here, each with its one method. */
const FORWARDABLE_AUTH_ROUTES: Record<string, string> = {
  [AUTH_ENDPOINTS.me]: 'GET',
  [AUTH_ENDPOINTS.companies]: 'GET',
  [AUTH_ENDPOINTS.activeCompany]: 'POST',
  [AUTH_ENDPOINTS.session]: 'GET',
  [AUTH_ENDPOINTS.access]: 'GET',
};

/**
 * Session endpoints have dedicated handlers (they set cookies); everything else under /auth is
 * not reachable from the browser, except the routes listed above.
 * Compared case-insensitively because the backend router ignores case.
 */
const isForwardable = (path: string, method: string): boolean =>
  !path.toLowerCase().startsWith('/auth/') || FORWARDABLE_AUTH_ROUTES[path] === method;

const forwardedHeadersSchema = z.object({
  [WORKING_COMPANY_HEADER]: z.uuid().optional(),
  // Percent-encoded by the browser, so the length that counts is the decoded one.
  [CONFIRM_PASSWORD_HEADER]: z
    .string()
    .refine((value) => {
      const password = decodeConfirmPassword(value);
      return Boolean(password) && (password?.length ?? 0) <= LOGIN_PASSWORD_MAX_LENGTH;
    })
    .optional(),
  [IDEMPOTENCY_KEY_HEADER]: z.string().max(IDEMPOTENCY_KEY_MAX_LENGTH).optional(),
});

/** The headers of the browser that go on to the backend; `null` when one of them is malformed. */
const readForwardedHeaders = (request: Request): Record<string, string> | null => {
  const parsed = forwardedHeadersSchema.safeParse(
    Object.fromEntries(
      Object.keys(forwardedHeadersSchema.shape).map((name) => [
        name,
        request.headers.get(name) ?? undefined,
      ]),
    ),
  );
  if (!parsed.success) return null;
  return Object.fromEntries(
    Object.entries(parsed.data).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
};

/** `POST /partner-imports` through here: the one large body the backend takes. */
const PARTNER_IMPORT_UPLOAD_PATH = `${BACKEND_PROXY_PATH}/partner-imports`;

/**
 * Refuses a body larger than the backend takes on any route before it is read into memory. The
 * backend holds the other routes to a smaller limit of its own; an import of partners too large
 * gets the code the import page explains.
 */
export const limitBackendBody = bodyLimit({
  maxSize: PARTNER_IMPORT_MAX_BODY_BYTES,
  onError: (context) => {
    const isImportUpload =
      context.req.method === 'POST' && context.req.path === PARTNER_IMPORT_UPLOAD_PATH;
    return respondWithError(
      context,
      413,
      `A request takes at most ${PARTNER_IMPORT_MAX_BODY_BYTES} bytes`,
      isImportUpload ? EApiErrorCode.PartnerImportTooLarge : undefined,
    );
  },
});

/** The routes that take a file, as a `multipart/form-data` body. Every other write is JSON. */
const FILE_UPLOAD_PATHS = [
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

/** Uploads for the caller's own record: taken from someone with no working company too. */
const OWN_UPLOAD_PATHS: readonly string[] = [PROFILE_ENDPOINTS.payrollDocuments];

/**
 * A page of another site can post a form with files but cannot add the working company header, so
 * asking for it keeps such a post out, as asking for JSON does on the other routes. An upload for
 * the caller's own record names no company: it carries a header of its own instead.
 */
const isFileUpload = (request: Request, path: string): boolean => {
  if (request.method !== 'POST' || !isMultipartRequest(request)) return false;
  if (OWN_UPLOAD_PATHS.includes(path)) return request.headers.has(OWN_UPLOAD_HEADER);
  return FILE_UPLOAD_PATHS.includes(path) && request.headers.has(WORKING_COMPANY_HEADER);
};

/** The imports of catch-up entries (UC 4.17) and of payroll (UC 4.16). */
const LONG_RUNNING_PATHS = ['/entry-imports', '/payroll-imports'];

/**
 * Whether the backend may take longer over the route than over the others: a file of 10,000 rows is
 * read, checked, and made into entries or posted in one go. Its page waits as long.
 */
const isLongRunning = (path: string): boolean =>
  LONG_RUNNING_PATHS.some((base) => path === base || path.startsWith(`${base}/`));

/**
 * Same-origin pass-through to the backend: adds `Authorization: Bearer` from the httpOnly
 * access cookie, the browser's address and the request id, and passes on the working company, the
 * confirmation password and the idempotency key of a write. A 401 is returned as-is; the browser
 * client refreshes once and retries.
 */
export const forwardToBackend = async (context: TAppContext): Promise<Response> => {
  const { pathname, search } = new URL(context.req.url);
  const path = normalisePath(pathname.slice(BACKEND_PROXY_PATH.length));
  const { method } = context.req;
  if (!path || !isForwardable(path, method)) return respondWithError(context, 404, 'Not found');

  const isMutation = !['GET', 'HEAD'].includes(method);
  const isUpload = isFileUpload(context.req.raw, path);
  if (isMutation && !isUpload && !isJsonRequest(context.req.raw)) {
    return respondWithError(context, 415, NOT_JSON_MESSAGE);
  }

  const headers = readForwardedHeaders(context.req.raw);
  if (!headers) {
    return respondWithError(context, 400, 'Invalid input', EApiErrorCode.ValidationFailed);
  }
  // The type of a multipart body names the boundary between its parts, so it goes on as it came.
  const contentType = isUpload ? context.req.header('content-type') : undefined;

  const upstream = await requestBackend(`${path}${search}`, {
    method,
    headers: contentType ? { ...headers, 'content-type': contentType } : headers,
    // Bytes, not text: a file would not survive being read as text.
    body: isMutation ? await context.req.arrayBuffer() : undefined,
    accessToken: getCookie(context, ACCESS_TOKEN_COOKIE),
    timeoutMs: isLongRunning(path) ? env.BACKEND_LONG_TIMEOUT_MS : undefined,
    ...readRequestOrigin(context),
  });
  return relayResponse(upstream);
};
