/**
 * Until the clock shows a later millisecond. Code that asks which of two events came first reads
 * two within one millisecond as one, and a test may well be that quick.
 */
export const passMillisecond = async (): Promise<void> => {
  const start = Date.now();
  await vi.waitUntil(() => Date.now() > start, { interval: 1 });
};
