import { FiltersFailure, OptionFilter } from '@/features/list-filter';

import { useUserFiltersQuery, useUserListParams, useUsersQuery } from '../hooks';
import { toUserListQuery } from '../search-params';
import styles from './user.module.css';

import type { ComponentProps } from 'react';

/** A filter of the user list whose options come with `GET /users/filters`. */
export const UserOptionFilter = (props: Omit<ComponentProps<typeof OptionFilter>, 'isReading'>) => (
  <OptionFilter {...props} isReading={useUserFiltersQuery().isFetching} />
);

/** Why those options could not be read, unless the list says it already. Hidden with them on a phone. */
export const UserFiltersFailure = () => {
  const [params] = useUserListParams();
  const list = useUsersQuery(toUserListQuery(params));
  return <FiltersFailure className={styles.wideFilter} list={list} read={useUserFiltersQuery()} />;
};
