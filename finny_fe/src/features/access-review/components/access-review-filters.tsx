import { FiltersFailure, OptionFilter } from '@/features/list-filter';

import {
  useAccessReviewFiltersQuery,
  useAccessReviewParams,
  useAccessReviewQuery,
  useReviewSessionsQuery,
  useSessionsParams,
  useSessionUserFilter,
} from '../hooks';
import { toAccessReviewQuery, toSessionReviewQuery } from '../search-params';

import type { ComponentProps } from 'react';

/** A filter of the review whose options come with `GET /access-review/filters`. */
export const ReviewOptionFilter = (
  props: Omit<ComponentProps<typeof OptionFilter>, 'isReading'>,
) => <OptionFilter {...props} isReading={useAccessReviewFiltersQuery().isFetching} />;

/** Why those options could not be read, unless the list says it already. */
export const ReviewFiltersFailure = () => {
  const [params] = useAccessReviewParams();
  const list = useAccessReviewQuery(toAccessReviewQuery(params));
  return <FiltersFailure list={list} read={useAccessReviewFiltersQuery()} />;
};

/**
 * Why the people of the sessions tab could not be read, unless the list says it already: it does for
 * any failure while it waits for them.
 */
export const SessionUsersFailure = () => {
  const [params] = useSessionsParams();
  const { usersQuery, selectedUser, isAwaitingUsers } = useSessionUserFilter();
  // Follows the read of the list, which asks for it itself (`SessionList`).
  const list = useReviewSessionsQuery(toSessionReviewQuery(params, selectedUser?.id), {
    isEnabled: false,
  });
  return isAwaitingUsers ? null : <FiltersFailure list={list} read={usersQuery} />;
};
