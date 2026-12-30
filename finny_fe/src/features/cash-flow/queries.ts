import { queryOptions, skipToken } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';

import { getCashFlowLine, getCashFlowLines } from './api';

import type { ICashFlowLineListQuery } from '@finny/shared';

export const cashFlowKeys = {
  /**
   * Under the keys of the entries (chốt 6b A1): amending, cancelling or reversing an entry rebuilds
   * its cash lines, and those writes already read `journalEntryKeys.all` again.
   */
  all: [...journalEntryKeys.all, 'cash-flow'] as const,
  lists: () => [...cashFlowKeys.all, 'list'] as const,
  list: (query: ICashFlowLineListQuery | null) => [...cashFlowKeys.lists(), query] as const,
  detail: (id: string | null) => [...cashFlowKeys.all, 'detail', id] as const,
};

/** `null` until the page knows its period: nothing is sent then. */
export const cashFlowLinesOptions = (query: ICashFlowLineListQuery | null) =>
  queryOptions({
    queryKey: cashFlowKeys.list(query),
    queryFn: query ? async ({ signal }) => getCashFlowLines(query, signal) : skipToken,
  });

/**
 * Read afresh each time the box opens, and forgotten with it: someone may have changed or split the
 * line meanwhile, and the box is filled in once, from what is read first.
 */
export const cashFlowLineOptions = (id: string | null) =>
  queryOptions({
    queryKey: cashFlowKeys.detail(id),
    queryFn: id ? async ({ signal }) => getCashFlowLine(id, signal) : skipToken,
    staleTime: 0,
    gcTime: 0,
  });
