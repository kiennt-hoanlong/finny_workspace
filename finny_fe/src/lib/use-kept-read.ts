import { useEffect } from 'react';

import { isApiError } from './api-error';
import { addFailedReload, readView } from './kept-read';

import type { UseQueryResult } from '@tanstack/react-query';

import type { IKeptReadOptions } from './kept-read';

/** A failure to show in the place of the page: what `renderError` of a screen takes, and why. */
interface IReadFailure {
  error: Error;
  requestId: string | undefined;
  onRetry: () => void;
}

export interface IKeptRead<T> {
  data: T | undefined;
  failure: IReadFailure | null;
}

/**
 * The read of a screen, by the rule of `readView`: `failure` goes in the place of the page,
 * neither is still loading, and `data` stays on screen while reading it again fails, with an open
 * dialog and what was typed in it. `ReloadFailureNotice` above the page tells of that failure. A
 * screen looks at nothing else of its query: no `isError`, no `throw`.
 */
export const useKeptRead = <T>(
  query: UseQueryResult<T>,
  options?: IKeptReadOptions,
): IKeptRead<T> => {
  const { refetch } = query;
  const { data, failure, reloadFailure } = readView(query, options);
  const isReloadFailed = reloadFailure !== null;
  const isConnectionLost = reloadFailure?.isConnectionLost ?? false;
  const requestId = reloadFailure?.requestId;

  useEffect(() => {
    if (!isReloadFailed) return undefined;
    const retry = (): void => {
      // Two parts of a page may show the same read: it is asked for once.
      void refetch({ cancelRefetch: false });
    };
    return addFailedReload({ isConnectionLost, requestId, retry });
  }, [isReloadFailed, isConnectionLost, requestId, refetch]);

  if (!failure) return { data, failure: null };
  return {
    data,
    failure: {
      error: failure,
      requestId: isApiError(failure) ? failure.requestId : undefined,
      onRetry: () => {
        void refetch();
      },
    },
  };
};
