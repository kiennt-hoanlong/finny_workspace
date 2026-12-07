import { getCookie } from 'hono/cookie';

import { ACCESS_TOKEN_COOKIE, AUTH_ENDPOINTS, BACKEND_PROXY_PATH } from '@/features/auth/config';

import { isJsonRequest, relayResponse, requestBackend } from './backend-request';
import { getClientIp } from './client-ip';

import type { Context } from 'hono';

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
 * access cookie and the browser's address. A 401 is returned as-is; the browser client refreshes
 * once and retries.
 */
export const forwardToBackend = async (context: Context): Promise<Response> => {
  const { pathname, search } = new URL(context.req.url);
  const path = normalisePath(pathname.slice(BACKEND_PROXY_PATH.length));
  if (!path || !isForwardable(path)) return context.body(null, 404);

  const { method } = context.req;
  const isMutation = !['GET', 'HEAD'].includes(method);
  if (isMutation && !isJsonRequest(context.req.raw)) return context.body(null, 415);

  const upstream = await requestBackend(`${path}${search}`, {
    method,
    body: isMutation ? await context.req.text() : undefined,
    accessToken: getCookie(context, ACCESS_TOKEN_COOKIE),
    clientIp: getClientIp(context),
  });
  return relayResponse(upstream);
};
