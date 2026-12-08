import { getCookie } from 'hono/cookie';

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

/**
 * Session endpoints have dedicated handlers (they set cookies); everything else under /auth is
 * not reachable from the browser. `GET /auth/me` is the only read-only exception.
 * Compared case-insensitively because the backend router ignores case.
 */
const isForwardable = (path: string): boolean =>
  !path.toLowerCase().startsWith('/auth/') || path === AUTH_ENDPOINTS.me;

/**
 * Same-origin pass-through to the backend: adds `Authorization: Bearer` from the httpOnly
 * access cookie, the browser's address and the request id. A 401 is returned as-is; the browser
 * client refreshes once and retries.
 */
export const forwardToBackend = async (context: TAppContext): Promise<Response> => {
  const { pathname, search } = new URL(context.req.url);
  const path = normalisePath(pathname.slice(BACKEND_PROXY_PATH.length));
  if (!path || !isForwardable(path)) return respondWithError(context, 404, 'Not found');

  const { method } = context.req;
  const isMutation = !['GET', 'HEAD'].includes(method);
  if (isMutation && !isJsonRequest(context.req.raw)) {
    return respondWithError(context, 415, NOT_JSON_MESSAGE);
  }

  const upstream = await requestBackend(`${path}${search}`, {
    method,
    body: isMutation ? await context.req.text() : undefined,
    accessToken: getCookie(context, ACCESS_TOKEN_COOKIE),
    clientIp: getClientIp(context),
    requestId: context.get('requestId'),
  });
  return relayResponse(upstream);
};
