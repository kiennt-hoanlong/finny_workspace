import type { ApiError } from './api-error';

/**
 * What a refusal quotes, named in the order the backend sends `mentions`, for the sentence of its
 * code: `{ code: 'USD', source: 'VCB-USD' }`. A value the backend left out is empty.
 */
export const pickMentionValues = (
  error: ApiError,
  names: readonly string[],
): Record<string, string> =>
  Object.fromEntries(names.map((name, index) => [name, error.mentions[index] ?? '']));
