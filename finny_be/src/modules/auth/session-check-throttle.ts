import { envSchema } from '../../config/env.schema';

/** Read on every request, for the reason `authThrottleLimit` gives. */
export const sessionCheckThrottleLimit = (): number =>
  envSchema.shape.SESSION_CHECK_THROTTLE_LIMIT.parse(process.env.SESSION_CHECK_THROTTLE_LIMIT);

/**
 * The pages ask on every navigation, and a whole office shares one address: the common limit would
 * leave thirty people three changes of page a minute each. Counted for this route alone.
 */
export const SESSION_CHECK_THROTTLE = {
  default: { limit: sessionCheckThrottleLimit, ttl: 60_000 },
};
