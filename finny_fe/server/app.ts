import { Hono } from 'hono';

import { BACKEND_PROXY_PATH } from '@/features/auth/config';

import { authRoutes } from './auth-routes';
import { forwardToBackend } from './backend-proxy';

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
} as const;

/** The `/api/*` surface the browser talks to. Static files are added in main.ts. */
export const createApp = (): Hono => {
  const app = new Hono();

  app.use(async (context, next) => {
    await next();
    Object.entries(SECURITY_HEADERS).forEach(([name, value]) => context.header(name, value));
  });

  app.get('/api/health', (context) => context.json({ status: 'ok', uptime: process.uptime() }));
  app.route('/api/auth', authRoutes);
  app.all(`${BACKEND_PROXY_PATH}/*`, forwardToBackend);
  app.all('/api/*', (context) => context.body(null, 404));

  return app;
};
