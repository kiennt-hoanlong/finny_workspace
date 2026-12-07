import path from 'node:path';

import { serve } from '@hono/node-server';

import { createApp } from './app';
import { env } from './env';
import { logger } from './logger';
import { addStaticRoutes } from './static';

// Built layout: dist/server/main.js next to dist/client/.
const CLIENT_DIR = path.resolve(import.meta.dirname, '../client');

const app = createApp();
addStaticRoutes(app, CLIENT_DIR);

const server = serve({ fetch: app.fetch, port: env.PORT, hostname: '0.0.0.0' }, ({ port }) =>
  logger.info({ port }, 'server.started'),
);

['SIGINT', 'SIGTERM'].forEach((signal) => {
  process.on(signal, () => {
    server.close();
    process.exit(0);
  });
});
