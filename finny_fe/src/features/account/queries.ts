import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { getAccount, getAccountHistory, getAccounts } from './api';

import type { IAccountListFilter } from '@finny/shared';

export const accountKeys = {
  all: ['accounts'] as const,
  lists: () => [...accountKeys.all, 'list'] as const,
  list: (filter: IAccountListFilter) => [...accountKeys.lists(), filter] as const,
  detail: (id: string) => [...accountKeys.all, 'detail', id] as const,
  history: (id: string) => [...accountKeys.detail(id), 'history'] as const,
};

/** The chart under a filter; the rows on screen stay while the next filter loads. */
export const accountListOptions = (filter: IAccountListFilter) =>
  queryOptions({
    queryKey: accountKeys.list(filter),
    queryFn: async ({ signal }) => getAccounts(filter, signal),
    placeholderData: keepPreviousData,
  });

/** Others change accounts too: read again each time a detail opens. */
export const accountHistoryOptions = (id: string) =>
  queryOptions({
    queryKey: accountKeys.history(id),
    queryFn: async ({ signal }) => getAccountHistory(id, signal),
    staleTime: 0,
  });

export const accountDetailOptions = (id: string) =>
  queryOptions({
    queryKey: accountKeys.detail(id),
    queryFn: async ({ signal }) => getAccount(id, signal),
  });
