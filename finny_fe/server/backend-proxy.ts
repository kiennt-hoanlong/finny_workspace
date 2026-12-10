import {
  CONFIRM_PASSWORD_HEADER,
  decodeConfirmPassword,
  EApiErrorCode,
  LOGIN_PASSWORD_MAX_LENGTH,
  PARTNER_IMPORT_MAX_BODY_BYTES,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { bodyLimit } from 'hono/body-limit';
import { getCookie } from 'hono/cookie';
import { z } from 'zod';

import { AUTH_ENDPOINTS, BACKEND_PROXY_PATH } from '@/lib/endpoints';

import { isJsonRequest, NOT_JSON_MESSAGE, relayResponse, requestBackend } from './backend-request';
import { getClientIp } from './client-ip';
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
});

/** The headers of the browser that go on to the backend; `null` when one of them is malformed. */
const readForwardedHeaders = (request: Request): Record<string, string> | null => {
  const parsed = forwardedHeadersSchema.safeParse({
    [WORKING_COMPANY_HEADER]: request.headers.get(WORKING_COMPANY_HEADER) ?? undefined,
    [CONFIRM_PASSWORD_HEADER]: request.headers.get(CONFIRM_PASSWORD_HEADER) ?? undefined,
  });
  if (!parsed.success) return null;
  return Object.fromEntries(
    Object.entries(parsed.data).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
};

/**
 * Same-origin pass-through to the backend: adds `Authorization: Bearer` from the httpOnly
 * access cookie, the browser's address and the request id, and passes on the working company and
 * the confirmation password of a write. A 401 is returned as-is; the browser client refreshes
 * once and retries.
 */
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

export const forwardToBackend = async (context: TAppContext): Promise<Response> => {
  const { pathname, search } = new URL(context.req.url);
  const path = normalisePath(pathname.slice(BACKEND_PROXY_PATH.length));
  const { method } = context.req;
  if (!path || !isForwardable(path, method)) return respondWithError(context, 404, 'Not found');

  const isMutation = !['GET', 'HEAD'].includes(method);
  if (isMutation && !isJsonRequest(context.req.raw)) {
    return respondWithError(context, 415, NOT_JSON_MESSAGE);
  }

  const headers = readForwardedHeaders(context.req.raw);
  if (!headers) {
    return respondWithError(context, 400, 'Invalid input', EApiErrorCode.ValidationFailed);
  }

  const upstream = await requestBackend(`${path}${search}`, {
    method,
    headers,
    body: isMutation ? await context.req.text() : undefined,
    accessToken: getCookie(context, ACCESS_TOKEN_COOKIE),
    clientIp: getClientIp(context),
    requestId: context.get('requestId'),
  });
  return relayResponse(upstream);
};
