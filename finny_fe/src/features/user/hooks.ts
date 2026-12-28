import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';
import { useLocation } from 'react-router';

import { createUser } from './api';
import {
  userByEmailOptions,
  userDetailOptions,
  userFiltersOptions,
  userHistoryOptions,
  userKeys,
  userListOptions,
} from './queries';
import { userNoticeStateSchema } from './schemas';
import { userListSearchParams } from './search-params';

import type { IUserListQuery } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

import type { IUserNotice } from './types';

/** Search text, filters and page of the user list, kept in the URL. */
export const useUserListParams = () => useQueryStates(userListSearchParams);

/** The previous page stays on screen while the next one loads, so the table does not flash empty. */
export const useUsersQuery = (filter: IUserListQuery) =>
  useQuery({ ...userListOptions(filter), placeholderData: keepPreviousData });

export const useUserFiltersQuery = () => useQuery(userFiltersOptions);

export const useUserQuery = (id: string) => useQuery(userDetailOptions(id));

/** The changes of the account between two days, newest first (UC 4.5 step 7). */
export const useUserHistoryQuery = (id: string, range: IHistoryRange) =>
  useInfiniteQuery(userHistoryOptions(id, range));

/** The account that already uses `email`; asked only once a save was refused for that email. */
export const useUserByEmailQuery = (email: string | null) =>
  useQuery({ ...userByEmailOptions(email ?? ''), enabled: email !== null });

export const useCreateUserMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createUser,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: userKeys.lists() }),
  });
};

/** The notices a create or an edit sent along when it opened the account page. */
export const useArrivalNotices = (): IUserNotice[] => {
  const { state } = useLocation();
  const arrival = userNoticeStateSchema.safeParse(state);
  return arrival.success ? arrival.data.userNotices : [];
};
