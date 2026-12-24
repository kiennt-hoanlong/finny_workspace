import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { getCashSourceAccountNumber, getCashSourceOptions, getCashSources } from './api';

import type { ICashSourceQuery } from '@finny/shared';

export const cashSourceKeys = {
  all: ['cash-sources'] as const,
  lists: () => [...cashSourceKeys.all, 'list'] as const,
  list: (query: ICashSourceQuery) => [...cashSourceKeys.lists(), query] as const,
  options: () => [...cashSourceKeys.all, 'options'] as const,
  accountNumber: (id: string) => [...cashSourceKeys.all, 'account-number', id] as const,
};

/** The sources under a filter; the rows on screen stay while the next filter loads. */
export const cashSourceListOptions = (query: ICashSourceQuery) =>
  queryOptions({
    queryKey: cashSourceKeys.list(query),
    queryFn: async ({ signal }) => getCashSources(query, signal),
    placeholderData: keepPreviousData,
    // `isAccountUsable` and `isCurrencyActive` follow catalogues that change on other pages.
    staleTime: 0,
  });

/** Read each time a form opens: who may keep the cash changes with the roles (QT-80). */
export const cashSourceFormOptions = () =>
  queryOptions({
    queryKey: cashSourceKeys.options(),
    queryFn: async ({ signal }) => getCashSourceOptions(signal),
    staleTime: 0,
  });

/** Read once "Hiện" is pressed, and dropped when the page is left. */
export const cashSourceAccountNumberOptions = (id: string) =>
  queryOptions({
    queryKey: cashSourceKeys.accountNumber(id),
    queryFn: async ({ signal }) => getCashSourceAccountNumber(id, signal),
    gcTime: 0,
  });
