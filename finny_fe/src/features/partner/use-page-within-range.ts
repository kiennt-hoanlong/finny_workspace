import { useEffect } from 'react';

import type { IPaginationMeta } from '@finny/shared';

/** A page of a list as its query holds it: the page asked for, or, while it is read, the one left. */
interface IPageQuery {
  data?: { meta: IPaginationMeta };
  isPlaceholderData: boolean;
}

/** The last page of a list: an empty list still has its one, empty, page. */
const getLastPage = (meta: IPaginationMeta): number => Math.max(1, meta.totalPages);

/** The API answered a page past the last one: what it held was decided or deleted meanwhile. */
export const isPastLastPage = (meta: IPaginationMeta | undefined): boolean =>
  meta !== undefined && meta.page > getLastPage(meta);

/**
 * Goes to the last page there is when the page asked for is past it, as after the last row of a
 * page was decided, or with a link to a page that has since emptied. Without this the list shows
 * nothing and has no pager to leave by. Only the API's answer for the page asked for decides: the
 * page left, kept on screen while it is read, would send the user there again and again.
 */
export const usePageWithinRange = (query: IPageQuery, setPage: (page: number) => void): void => {
  const meta = query.isPlaceholderData ? undefined : query.data?.meta;
  const lastPage = meta && isPastLastPage(meta) ? getLastPage(meta) : undefined;
  useEffect(() => {
    if (lastPage !== undefined) setPage(lastPage);
  }, [lastPage, setPage]);
};
