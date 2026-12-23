import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { getDefaultAccounts } from './api';

import type { IDefaultAccountListQuery } from '@finny/shared';

export const defaultAccountKeys = {
  all: ['default-accounts'] as const,
  lists: () => [...defaultAccountKeys.all, 'list'] as const,
  list: (query: IDefaultAccountListQuery) => [...defaultAccountKeys.lists(), query] as const,
};

/** The rows under the filters; the rows on screen stay while the next ones load. */
export const defaultAccountListOptions = (query: IDefaultAccountListQuery) =>
  queryOptions({
    queryKey: defaultAccountKeys.list(query),
    queryFn: async ({ signal }) => getDefaultAccounts(query, signal),
    placeholderData: keepPreviousData,
  });
