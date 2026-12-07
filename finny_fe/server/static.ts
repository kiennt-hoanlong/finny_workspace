import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { serveStatic } from '@hono/node-server/serve-static';

import type { Hono } from 'hono';

import type { IAppEnv } from './request-context';

const IMMUTABLE = 'public, max-age=31536000, immutable';

/**
 * Serves the Vite build. Hashed files under /assets are cached forever and 404 when missing;
 * any other unknown path gets index.html so the client router can render it.
 */
export const addStaticRoutes = (app: Hono<IAppEnv>, root: string): void => {
  app.use(
    '/assets/*',
    serveStatic({
      root,
      onFound: (_file, context) => context.header('Cache-Control', IMMUTABLE),
    }),
  );
  app.get('/assets/*', (context) => context.body(null, 404));
  app.use(serveStatic({ root }));
  app.get('*', async (context) => {
    context.header('Cache-Control', 'no-cache');
    return context.html(await readFile(path.join(root, 'index.html'), 'utf8'));
  });
};
