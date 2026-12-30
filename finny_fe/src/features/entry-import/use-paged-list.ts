import { useState } from 'react';

import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';

import type { IPaginationMeta } from '@finny/shared';

interface IPagedList<T> {
  items: T[];
  meta: IPaginationMeta;
  setPage: (page: number) => void;
}

/**
 * A long list the page holds whole, 50 at a time ("50 câu một trang"). One that gets shorter while
 * its last page is on screen shows the last page there is.
 */
export const usePagedList = <T>(rows: readonly T[]): IPagedList<T> => {
  const [askedPage, setPage] = useState(1);
  const limit = ADMIN_LIST_PAGE_SIZE;
  const totalPages = Math.ceil(rows.length / limit);
  const page = Math.min(askedPage, Math.max(1, totalPages));
  return {
    items: rows.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total: rows.length, totalPages },
    setPage,
  };
};
