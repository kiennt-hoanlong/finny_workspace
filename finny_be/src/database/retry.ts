const FIRST_RETRY_DELAY_MS = 10;

/**
 * Waits before a transaction that collided with another is run again. Doubles with each attempt,
 * and the random factor keeps the colliding requests from retrying together.
 */
export const pauseBeforeRetry = (attempt: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, FIRST_RETRY_DELAY_MS * 2 ** (attempt - 1) * (0.5 + Math.random()));
  });
