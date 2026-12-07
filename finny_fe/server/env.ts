import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  // Backend base URL incl. prefix and version, e.g. http://localhost:4000/api/v1.
  // Only this server talks to the backend (Authorization: Bearer); the browser never does.
  API_URL: z.url(),
});

/** An empty string means "not set", so defaults apply. */
const definedEnv = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== ''),
);

/** Parsed on import: the process fails at startup when a variable is missing or invalid. */
export const env = envSchema.parse(definedEnv);
