import path from 'node:path';

import { getRequestListener } from '@hono/node-server';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

import type { Plugin } from 'vite';

/** Dev only: runs the `/api/*` server inside Vite, so one process serves everything. */
const apiDevServer = (): Plugin => ({
  name: 'finny-api-dev-server',
  apply: 'serve',
  configureServer(server) {
    // `env` carries the Node request, which the server reads the browser's address from.
    const listener = getRequestListener(async (request, env) => {
      const { createApp } = await server.ssrLoadModule('/server/app.ts');
      return createApp().fetch(request, env);
    });
    server.middlewares.use((request, response, next) => {
      if (request.url?.startsWith('/api/')) {
        void listener(request, response);
        return;
      }
      next();
    });
  },
});

export default defineConfig(({ mode, isSsrBuild }) => {
  // Server variables (API_URL, LOG_LEVEL) for the dev API. Only VITE_* reach the browser.
  Object.entries(loadEnv(mode, import.meta.dirname, '')).forEach(([name, value]) => {
    process.env[name] ??= value;
  });

  return {
    plugins: [react(), apiDevServer()],
    resolve: {
      alias: {
        '@mindra-ui': path.resolve(import.meta.dirname, 'src/mindra-ui'),
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    server: { port: 3000 },
    build: {
      outDir: isSsrBuild ? 'dist/server' : 'dist/client',
      // The server bundle is a plain Node program; public/ belongs to the client only.
      copyPublicDir: !isSsrBuild,
    },
    // Bundle the server's dependencies, so the runtime image needs no node_modules.
    ssr: { noExternal: isSsrBuild ? true : undefined },
  };
});
