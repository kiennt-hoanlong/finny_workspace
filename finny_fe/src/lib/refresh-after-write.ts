import { partialMatchKey } from '@tanstack/react-query';

import type { Query, QueryClient, QueryKey } from '@tanstack/react-query';

/** The `meta` of a query that a write must not make stale, nor read again. */
export const KEPT_AFTER_WRITE = { isKeptAfterWrite: true };

/**
 * Makes the queries stale and reads again those on screen. One being read for the first time, or for
 * a screen since closed, is not started again by TanStack: its answer may be older than the write
 * and would pass for fresh, so it is made stale once more when it comes. Only one on screen is
 * waited for. None is cancelled: a function may be waiting for it, and would take that for a failure.
 */
const readAgain = async (
  queryClient: QueryClient,
  predicate: (query: Query) => boolean,
): Promise<void> => {
  const waited: Promise<void>[] = [];
  queryClient
    .getQueryCache()
    .findAll({ fetchStatus: 'fetching', predicate })
    .filter((query) => query.state.data === undefined || !query.isActive())
    .forEach((query) => {
      const again = query.promise?.then(
        async () => queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true }),
        // Its screen tells the failure, and nothing old was kept.
        () => undefined,
      );
      if (again && query.isActive()) waited.push(again);
    });
  await Promise.all([queryClient.invalidateQueries({ predicate }), ...waited]);
};

/**
 * Called once a write went through. Every query of the tab becomes stale, whatever feature it is
 * of: what is on screen is read again now, the rest when it is next opened. Resolves once the keys
 * in `own`, those of the screen that wrote, are read again; the others are not waited for. A read
 * that fails is told by its own screen, never here: the write is done.
 *
 * `gone` is the key of what was deleted: it is not read again, which would only answer 404 while
 * its page closes.
 */
export const refreshAfterWrite = async (
  queryClient: QueryClient,
  own: readonly QueryKey[] = [],
  gone?: QueryKey,
): Promise<void> => {
  const isGone = ({ queryKey }: Query): boolean =>
    gone !== undefined && partialMatchKey(queryKey, gone);
  const isOwn = ({ queryKey }: Query): boolean => own.some((key) => partialMatchKey(queryKey, key));

  void queryClient.invalidateQueries({ predicate: isGone, refetchType: 'none' });
  const isStale = (query: Query): boolean => !isGone(query) && !query.meta?.isKeptAfterWrite;
  void readAgain(queryClient, (query) => isStale(query) && !isOwn(query));
  await readAgain(queryClient, (query) => isStale(query) && isOwn(query));
};
