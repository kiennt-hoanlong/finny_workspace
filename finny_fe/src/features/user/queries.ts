import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { HISTORY_PAGES } from '@/features/record-history';

import { findUserByEmail, getUserById, getUserFilters, getUserHistory, getUsers } from './api';

import type { IUserListQuery } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filter: IUserListQuery) => [...userKeys.lists(), filter] as const,
  filters: () => [...userKeys.all, 'filters'] as const,
  detail: (id: string) => [...userKeys.all, 'detail', id] as const,
  histories: (id: string) => [...userKeys.all, 'history', id] as const,
  history: (id: string, range: IHistoryRange) => [...userKeys.histories(id), range] as const,
  byEmail: (email: string) => [...userKeys.all, 'by-email', email] as const,
};

export const userListOptions = (filter: IUserListQuery) =>
  queryOptions({ queryKey: userKeys.list(filter), queryFn: async () => getUsers(filter) });

export const userFiltersOptions = queryOptions({
  queryKey: userKeys.filters(),
  queryFn: getUserFilters,
});

/** Read afresh each time the page shows: someone else may have locked or changed the account. */
export const userDetailOptions = (id: string) =>
  queryOptions({
    queryKey: userKeys.detail(id),
    queryFn: async () => getUserById(id),
    staleTime: 0,
  });

export const userHistoryOptions = (id: string, range: IHistoryRange) =>
  infiniteQueryOptions({
    queryKey: userKeys.history(id, range),
    queryFn: async ({ pageParam }) => getUserHistory(id, range, pageParam),
    ...HISTORY_PAGES,
  });

export const userByEmailOptions = (email: string) =>
  queryOptions({
    queryKey: userKeys.byEmail(email),
    queryFn: async () => findUserByEmail(email),
  });
