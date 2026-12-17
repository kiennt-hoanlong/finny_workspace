import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { getAccount, getAccountHistory, getAccountRaisePreview, getAccounts } from './api';

import type { EManualControlLevel, IAccountListFilter } from '@finny/shared';

export const accountKeys = {
  all: ['accounts'] as const,
  lists: () => [...accountKeys.all, 'list'] as const,
  list: (filter: IAccountListFilter) => [...accountKeys.lists(), filter] as const,
  detail: (id: string) => [...accountKeys.all, 'detail', id] as const,
  history: (id: string) => [...accountKeys.detail(id), 'history'] as const,
  raise: (id: string, level: EManualControlLevel) =>
    [...accountKeys.detail(id), 'raise', level] as const,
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

/** The children below change with every write, by anyone: read again before each save. */
export const accountRaisePreviewOptions = (id: string, level: EManualControlLevel) =>
  queryOptions({
    queryKey: accountKeys.raise(id, level),
    queryFn: async ({ signal }) => getAccountRaisePreview(id, level, signal),
    staleTime: 0,
  });

export const accountDetailOptions = (id: string) =>
  queryOptions({
    queryKey: accountKeys.detail(id),
    queryFn: async ({ signal }) => getAccount(id, signal),
  });
