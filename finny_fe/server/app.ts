import { Hono } from 'hono';

import { BACKEND_PROXY_PATH } from '@/lib/endpoints';

import { authRoutes } from './auth-routes';
import { forwardToBackend, limitBackendBody } from './backend-proxy';
import { logger } from './logger';
import { assignRequestId, respondWithError } from './request-context';
import { refuseOtherUser } from './session-user';

import type { IAppEnv } from './request-context';

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
} as const;

/** The `/api/*` surface the browser talks to. Static files are added in main.ts. */
export const createApp = (): Hono<IAppEnv> => {
  const app = new Hono<IAppEnv>();

  app.use(assignRequestId);
  // A bug in a handler, or a backend response cut off halfway: logged here, never shown.
  app.onError((error, context) => {
    logger.error({ err: error, requestId: context.get('requestId') }, 'request.failed');
    return respondWithError(context, 500, 'Internal server error');
  });
  app.use(async (context, next) => {
    await next();
    Object.entries(SECURITY_HEADERS).forEach(([name, value]) => context.header(name, value));
  });

  app.get('/api/health', (context) => context.json({ status: 'ok', uptime: process.uptime() }));
  app.route('/api/auth', authRoutes);
  app.all(`${BACKEND_PROXY_PATH}/*`, refuseOtherUser, limitBackendBody, forwardToBackend);
  app.all('/api/*', (context) => respondWithError(context, 404, 'Not found'));

  return app;
};
