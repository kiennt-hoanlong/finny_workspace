import { renderHook } from '@testing-library/react';

import { isPastLastPage, usePageWithinRange } from './use-page-within-range';

import type { IPaginationMeta } from '@finny/shared';

const emptied = { page: 2, limit: 10, total: 0, totalPages: 0 };

describe('isPastLastPage', () => {
  it('is past the last page of a list from the page after it', () => {
    expect(isPastLastPage({ page: 3, limit: 10, total: 15, totalPages: 2 })).toBe(true);
    expect(isPastLastPage({ page: 2, limit: 10, total: 15, totalPages: 2 })).toBe(false);
  });

  it('counts the one page of an empty list, so a list emptied on page 2 is past it', () => {
    expect(isPastLastPage(emptied)).toBe(true);
    expect(isPastLastPage({ ...emptied, page: 1 })).toBe(false);
  });

  it('is not past anything while the page has not come', () => {
    expect(isPastLastPage(undefined)).toBe(false);
  });
});

/** A page as its query holds it: the one asked for, or the one before while it is read. */
const pageQuery = (meta: IPaginationMeta, isPlaceholderData = false) => ({
  data: { meta },
  isPlaceholderData,
});

describe('usePageWithinRange', () => {
  it('goes back to the first page once the list has emptied, where no pager would say 2 of 1', () => {
    const setPage = vi.fn();

    renderHook(() => {
      usePageWithinRange(pageQuery(emptied), setPage);
    });

    expect(setPage).toHaveBeenCalledWith(1);
  });

  it('goes back to the last page there is', () => {
    const setPage = vi.fn();

    renderHook(() => {
      usePageWithinRange(pageQuery({ page: 4, limit: 10, total: 15, totalPages: 2 }), setPage);
    });

    expect(setPage).toHaveBeenCalledWith(2);
  });

  it('waits for the page asked for: the page left, kept on screen meanwhile, decides nothing', () => {
    const setPage = vi.fn();

    renderHook(() => {
      usePageWithinRange(pageQuery(emptied, true), setPage);
    });

    expect(setPage).not.toHaveBeenCalled();
  });
});
