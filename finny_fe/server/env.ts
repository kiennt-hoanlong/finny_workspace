import { isIP } from 'node:net';

import { z } from 'zod';

const splitList = (value: string): string[] =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

/** One IP address or CIDR range. A zero-length prefix (everyone) is rejected on purpose. */
const isAddressOrRange = (entry: string): boolean => {
  const [address = '', prefix, ...rest] = entry.split('/');
  const version = isIP(address);
  if (version === 0 || address.includes('%') || rest.length > 0) return false;
  if (prefix === undefined) return true;
  const bits = Number(prefix);
  return /^\d{1,3}$/.test(prefix) && bits >= 1 && bits <= (version === 4 ? 32 : 128);
};

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  // Backend base URL incl. prefix and version, e.g. http://localhost:4000/api/v1.
  // Only this server talks to the backend (Authorization: Bearer); the browser never does.
  API_URL: z.url(),
  // How long one call to the backend may take before this server answers 504. Keep it above the
  // backend's slowest route and below the browser's own limit (REQUEST_TIMEOUT_MS in api-client).
  BACKEND_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  // The same for the few routes that work for long (`isLongRunning` in backend-proxy). Keep it
  // below what nginx waits for this server: 60 seconds unless it is told otherwise.
  BACKEND_LONG_TIMEOUT_MS: z.coerce.number().int().positive().default(55_000),
  // Reverse proxies in front of this server (nginx) whose X-Forwarded-For names the browser.
  // Empty: trust none and use the socket address (right when browsers connect directly).
  TRUST_PROXY: z
    .string()
    .default('')
    .refine((value) => splitList(value).every(isAddressOrRange), {
      error: 'must be a comma-separated list of IP addresses or CIDR ranges (prefix 1 or longer)',
    })
    .transform(splitList),
});

/** An empty string means "not set", so defaults apply. */
const definedEnv = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== ''),
);

/** Parsed on import: the process fails at startup when a variable is missing or invalid. */
export const env = envSchema.parse(definedEnv);
