import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** The playground is its own Vite app (npm run ui:dev): never part of the host app's build. */
export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  server: { port: 3100 },
});
