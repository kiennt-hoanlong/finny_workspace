import { withJsonHeaders } from '@/lib/http';

import { env } from './env';
import { logger } from './logger';

const BAD_GATEWAY = 502;

/** Server → backend call with the Bearer token. Unreachable backend → generic 502. */
export const requestBackend = async (
  path: string,
  init: RequestInit & { accessToken?: string } = {},
): Promise<Response> => {
  const { accessToken, ...requestInit } = init;
  const headers = withJsonHeaders(requestInit);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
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
