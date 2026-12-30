import { useEffect } from 'react';

import { isApiError } from './api-error';
import { addFailedReload, readView } from './kept-read';

import type { UseQueryResult } from '@tanstack/react-query';

import type { IKeptRead, IKeptReadOptions } from './kept-read';

/**
 * The read of a screen, by the rule of `readView`: `failure` goes in the place of the page,
 * `waiting` says neither is there yet, and `data` stays on screen while reading it again fails,
 * with an open dialog and what was typed in it. `ReloadFailureNotice` above the page tells of that
 * failure. A screen looks at nothing else of its query: no `isError`, no `throw`.
 */
export const useKeptRead = <T>(
  query: Pick<UseQueryResult<T>, 'data' | 'error' | 'fetchStatus' | 'refetch'>,
  options?: IKeptReadOptions,
): IKeptRead<T> => {
  const { refetch } = query;
  const isReading = query.fetchStatus === 'fetching';
  const { data, failure, reloadFailure, waiting } = readView(query, options);
  const isReloadFailed = reloadFailure !== null;
  const isConnectionLost = reloadFailure?.isConnectionLost ?? false;
  const requestId = reloadFailure?.requestId;

  useEffect(() => {
    if (!isReloadFailed) return undefined;
    const reload = (): void => {
      // Two parts of a page may show the same read: it is asked for once.
      void refetch({ cancelRefetch: false });
    };
    return addFailedReload({ isConnectionLost, requestId, retry: reload });
  }, [isReloadFailed, isConnectionLost, requestId, refetch]);

  const retry = (): void => {
    void refetch();
  };
  if (!failure) return { data, failure: null, waiting, isReading, retry };
  const failedId = isApiError(failure) ? failure.requestId : undefined;
  return {
    data,
    failure: { error: failure, requestId: failedId, onRetry: retry },
    waiting,
    isReading,
    retry,
  };
};
