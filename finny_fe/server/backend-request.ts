import { withJsonHeaders } from '@/lib/http';

import { env } from './env';
import { logger } from './logger';

const BAD_GATEWAY = 502;

interface IBackendRequestInit extends RequestInit {
  accessToken?: string;
  /**
   * The browser's address (`getClientIp`). The backend rate-limits by it, so it is required:
   * a call without it would count against this server's own address, shared by every user.
   */
  clientIp: string | undefined;
}

/**
 * Server → backend call with the Bearer token and the browser's address. Every call to the
 * backend goes through here. Unreachable backend → generic 502.
 */
export const requestBackend = async (
  path: string,
  init: IBackendRequestInit,
): Promise<Response> => {
  const { accessToken, clientIp, ...requestInit } = init;
  const headers = withJsonHeaders(requestInit);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  // Set, never appended or copied from the browser: the backend trusts this header from us.
  if (clientIp) headers.set('X-Forwarded-For', clientIp);
  else headers.delete('X-Forwarded-For');
  try {
    return await fetch(`${env.API_URL}${path}`, { ...requestInit, headers, cache: 'no-store' });
  } catch (error) {
    logger.error({ err: error }, 'backend.unreachable');
    return Response.json({ message: 'Bad gateway' }, { status: BAD_GATEWAY });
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
