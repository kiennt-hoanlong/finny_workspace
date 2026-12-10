import { queryOptions } from '@tanstack/react-query';

import { findUserByEmail, getUserById, getUserFilters, getUsers } from './api';

import type { IUserListQuery } from '@finny/shared';

export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filter: IUserListQuery) => [...userKeys.lists(), filter] as const,
  filters: () => [...userKeys.all, 'filters'] as const,
  detail: (id: string) => [...userKeys.all, 'detail', id] as const,
  byEmail: (email: string) => [...userKeys.all, 'by-email', email] as const,
};

export const userListOptions = (filter: IUserListQuery) =>
  queryOptions({ queryKey: userKeys.list(filter), queryFn: async () => getUsers(filter) });

export const userFiltersOptions = queryOptions({
  queryKey: userKeys.filters(),
  queryFn: getUserFilters,
});

export const userDetailOptions = (id: string) =>
  queryOptions({ queryKey: userKeys.detail(id), queryFn: async () => getUserById(id) });

export const userByEmailOptions = (email: string) =>
  queryOptions({
    queryKey: userKeys.byEmail(email),
    queryFn: async () => findUserByEmail(email),
  });
