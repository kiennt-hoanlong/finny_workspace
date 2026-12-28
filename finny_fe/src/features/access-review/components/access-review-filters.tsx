import { FiltersFailure, OptionFilter } from '@/features/list-filter';

import { useAccessReviewFiltersQuery, useAccessReviewParams, useAccessReviewQuery } from '../hooks';
import { toAccessReviewQuery } from '../search-params';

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
