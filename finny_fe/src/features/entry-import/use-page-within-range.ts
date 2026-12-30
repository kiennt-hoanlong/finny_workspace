import { useEffect } from 'react';

import type { IPaginationMeta } from '@finny/shared';

/**
 * Leads a page past the last one, as in a link kept from before rows were deleted, to the last
 * page there is: without that the list would show nothing and have no pager to leave by. `meta` is
 * of the answer for the page asked for, `undefined` while a page kept on screen stands in for it.
 */
export const usePageWithinRange = (
  meta: IPaginationMeta | undefined,
  setPage: (page: number) => void,
): void => {
  const lastPage = meta ? Math.max(1, meta.totalPages) : undefined;
  const isPastLastPage = meta !== undefined && lastPage !== undefined && meta.page > lastPage;
  useEffect(() => {
    if (isPastLastPage) setPage(lastPage);
  }, [isPastLastPage, lastPage, setPage]);
};
