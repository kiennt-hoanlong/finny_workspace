import { useCallback, useContext, useSyncExternalStore } from 'react';

import { notifyManager, QueryClientContext } from '@tanstack/react-query';

import { isConnectionLost, isReadPaused } from '@/lib';

import type { Query, QueryClient } from '@tanstack/react-query';

const isWaitingForNetwork = ({ state }: Query): boolean => isReadPaused(state);

/** The reads something on screen is showing. */
const findShown = (client: QueryClient | undefined): Query[] =>
  client
    ?.getQueryCache()
    .getAll()
    .filter((query) => query.isActive()) ?? [];

/** Reads the query cache and follows it. A tree without a query client has no reads to look at. */
const useShownQueries = (check: (queries: Query[]) => boolean): boolean => {
  const client = useContext(QueryClientContext);
  const subscribe = useCallback(
    // Batched as TanStack's own hooks are: the cache also reports while another component renders.
    (onChange: () => void) =>
      client?.getQueryCache().subscribe(notifyManager.batchCalls(onChange)) ?? (() => undefined),
    [client],
  );
  return useSyncExternalStore(subscribe, () => check(findShown(client)));
};

const areFailuresLost = (queries: Query[]): boolean => {
  const failed = queries.filter(({ state }) => state.status === 'error');
  return failed.length > 0 && failed.every(({ state }) => isConnectionLost(state.error));
};

/**
 * Whether what failed on the page is the connection to Finny (MSG-CHUNG-35). A caller that holds
 * the error passes it; the others are told by the reads on screen that failed, which must all have
 * failed that way: one failure of another kind keeps the general sentence.
 */
export const useConnectionLost = (error?: unknown): boolean => {
  const isEveryReadLost = useShownQueries(areFailuresLost);
  return error === undefined ? isEveryReadLost : isConnectionLost(error);
};

/**
 * Whether the page waits for a first read that cannot start while the browser is offline, and how
 * to ask for it again. It also starts by itself once the network is back.
 */
export const useOfflineLoad = (): { isOffline: boolean; retry: () => void } => {
  const client = useContext(QueryClientContext);
  const isOffline = useShownQueries((queries) => queries.some(isWaitingForNetwork));
  return {
    isOffline,
    retry: () => {
      void client?.refetchQueries({ type: 'active', predicate: isWaitingForNetwork });
    },
  };
};
