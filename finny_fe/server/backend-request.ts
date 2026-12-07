import { REQUEST_ID_HEADER } from '@finny/shared';

import { withJsonHeaders } from '@/lib/http';

import { env } from './env';
import { logger } from './logger';
import { composeErrorBody } from './request-context';

const BAD_GATEWAY = 502;
const GATEWAY_TIMEOUT = 504;

/** What `AbortSignal.timeout` rejects a fetch with. */
const isTimeout = (error: unknown): boolean =>
  error instanceof Error && error.name === 'TimeoutError';

export const NOT_JSON_MESSAGE = 'Content-Type must be application/json';

interface IBackendRequestInit extends RequestInit {
  accessToken?: string;
  /**
   * The browser's address (`getClientIp`). The backend rate-limits by it, so it is required:
   * a call without it would count against this server's own address, shared by every user.
   */
  clientIp: string | undefined;
  /** This request's id (`assignRequestId`): the backend logs under it too. */
  requestId: string;
}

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
  const { accessToken, clientIp, requestId, ...requestInit } = init;
  const headers = withJsonHeaders(requestInit);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  // Set, never appended or copied from the browser: the backend trusts this header from us.
  if (clientIp) headers.set('X-Forwarded-For', clientIp);
  else headers.delete('X-Forwarded-For');
  headers.set(REQUEST_ID_HEADER, requestId);
  try {
    return await fetch(`${env.API_URL}${path}`, {
      ...requestInit,
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(env.BACKEND_TIMEOUT_MS),
    });
  } catch (error) {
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

const FORWARDED_HEADERS = ['content-type', 'retry-after'] as const;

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

/** CSRF guard for cookie-authenticated mutations: only JSON (cross-site forms can't send it). */
export const isJsonRequest = (request: Request): boolean =>
  request.headers.get('content-type')?.toLowerCase().startsWith('application/json') ?? false;
