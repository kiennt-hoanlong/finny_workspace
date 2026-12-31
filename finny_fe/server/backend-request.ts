import { REQUEST_ID_HEADER } from '@finny/shared';

import { withJsonHeaders } from '@/lib/http';

import { getClientIp } from './client-ip';
import { env } from './env';
import { logger } from './logger';
import { composeErrorBody } from './request-context';

import type { TAppContext } from './request-context';

const BAD_GATEWAY = 502;
const GATEWAY_TIMEOUT = 504;

/** What `AbortSignal.timeout` rejects a fetch with. */
const isTimeout = (error: unknown): boolean =>
  error instanceof Error && error.name === 'TimeoutError';

export const NOT_JSON_MESSAGE = 'Content-Type must be application/json';

const USER_AGENT_MAX_LENGTH = 512;

/** Whose request a backend call is made for. */
export interface IRequestOrigin {
  /**
   * The browser's address (`getClientIp`). The backend rate-limits by it, so it is required:
   * a call without it would count against this server's own address, shared by every user.
   */
  clientIp: string | undefined;
  /** What the browser calls itself: the backend keeps it with the session and the audit log. */
  userAgent: string | undefined;
  /** This request's id (`assignRequestId`): the backend logs under it too. */
  requestId: string;
}

export const readRequestOrigin = (context: TAppContext): IRequestOrigin => ({
  clientIp: getClientIp(context),
  userAgent: context.req.header('user-agent')?.slice(0, USER_AGENT_MAX_LENGTH),
  requestId: context.get('requestId'),
});

interface IBackendRequestInit extends RequestInit, IRequestOrigin {
  accessToken?: string;
  /**
   * For a file too large to arrive within the wait (the audit log export): the wait ends once the
   * answer has started, and its body then takes the time it takes. The browser still gives the
   * whole call a limit of its own.
   */
  isLongDownload?: boolean;
}

/**
 * The signal a call is made under, and what ends its wait. `AbortSignal.timeout` would cut the
 * body of an answer as well, however far it has come.
 */
const startWait = (): { signal: AbortSignal; end: () => void } => {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException('The backend did not answer in time', 'TimeoutError'));
  }, env.BACKEND_TIMEOUT_MS);
  return { signal: controller.signal, end: () => clearTimeout(timer) };
};

/**
 * Server → backend call with the Bearer token, the browser's address and the request id. Every
 * call to the backend goes through here. Unreachable backend → 502, no answer within
 * BACKEND_TIMEOUT_MS → 504, both in the backend's error shape.
 *
 * A 504 does not say whether the backend carried the request out: it may still finish it. So a
 * write that timed out is never sent again from here.
 */
export const requestBackend = async (
  path: string,
  init: IBackendRequestInit,
): Promise<Response> => {
  const { accessToken, clientIp, userAgent, requestId, isLongDownload, ...requestInit } = init;
  const headers = withJsonHeaders(requestInit);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  // Set, never appended or copied from the browser: the backend trusts this header from us.
  if (clientIp) headers.set('X-Forwarded-For', clientIp);
  else headers.delete('X-Forwarded-For');
  // Without it the backend would record this server's own, the same for every user.
  if (userAgent) headers.set('User-Agent', userAgent);
  headers.set(REQUEST_ID_HEADER, requestId);
  const wait = isLongDownload ? startWait() : null;
  try {
    const response = await fetch(`${env.API_URL}${path}`, {
      ...requestInit,
      headers,
      cache: 'no-store',
      signal: wait?.signal ?? AbortSignal.timeout(env.BACKEND_TIMEOUT_MS),
    });
    wait?.end();
    return response;
  } catch (error) {
    wait?.end();
    const timedOut = isTimeout(error);
    logger.error({ err: error, requestId }, timedOut ? 'backend.timeout' : 'backend.unreachable');
    const statusCode = timedOut ? GATEWAY_TIMEOUT : BAD_GATEWAY;
    const [pathname = path] = path.split('?');
    return Response.json(
      composeErrorBody({
        statusCode,
        message: timedOut ? 'Gateway timeout' : 'Bad gateway',
        path: pathname,
        requestId,
      }),
      { status: statusCode },
    );
  }
};

// `content-disposition`: the name the backend gives a file it serves, such as an Excel export.
const FORWARDED_HEADERS = ['content-type', 'content-disposition', 'retry-after'] as const;

/** Re-sends a backend response (status, body, a few safe headers) to the browser. */
export const relayResponse = (upstream: Response): Response => {
  const headers = new Headers();
  FORWARDED_HEADERS.forEach((name) => {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  });
  return new Response(upstream.status === 204 ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
};

const hasContentType = (request: Request, type: string): boolean =>
  request.headers.get('content-type')?.toLowerCase().startsWith(type) ?? false;

/** CSRF guard for cookie-authenticated mutations: only JSON (cross-site forms can't send it). */
export const isJsonRequest = (request: Request): boolean =>
  hasContentType(request, 'application/json');

/** A cross-site form can send this type: the caller needs another guard against CSRF. */
export const isMultipartRequest = (request: Request): boolean =>
  hasContentType(request, 'multipart/form-data');
