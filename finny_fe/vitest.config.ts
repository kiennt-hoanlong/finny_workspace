import path from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@mindra-ui': path.resolve(import.meta.dirname, 'src/mindra-ui'),
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'http://localhost:3000' } },
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts', 'scripts/**/*.test.ts'],
    // A fake backend host served by MSW; a socket peer in 10.0.0.0/8 plays the reverse proxy.
    env: { API_URL: 'http://backend.test', TRUST_PROXY: '10.0.0.0/8' },
    coverage: {
      include: ['src/**/*.{ts,tsx}', 'server/**/*.ts'],
      exclude: ['**/index.ts', 'src/test-utils/**'],
    },
  },
});
