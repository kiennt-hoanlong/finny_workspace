import { QueryClient } from '@tanstack/react-query';

import { ApiContractError } from './api-contract-error';
import { isApiError } from './api-error';

const STALE_TIME_MS = 60_000;
const MAX_RETRIES = 2;

/** A 4xx answer will not change by asking again, and neither will a response of the wrong shape. */
const shouldRetry = (failureCount: number, error: Error): boolean =>
  !(isApiError(error) && error.status < 500) &&
  !(error instanceof ApiContractError) &&
  failureCount < MAX_RETRIES;

export const makeQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: { queries: { staleTime: STALE_TIME_MS, retry: shouldRetry } },
  });
