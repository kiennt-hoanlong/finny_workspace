import { envSchema } from '../../config/env.schema';

/**
 * Read on every request. A constant would be evaluated when this file is imported, which is
 * before ConfigModule has loaded `.env`, so the value set there would never be seen.
 */
export const authThrottleLimit = (): number =>
  envSchema.shape.AUTH_THROTTLE_LIMIT.parse(process.env.AUTH_THROTTLE_LIMIT);

/** Stricter limit for the public endpoints that take credentials or send mail. */
export const AUTH_THROTTLE = { default: { limit: authThrottleLimit, ttl: 60_000 } };
