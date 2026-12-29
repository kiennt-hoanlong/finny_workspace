import type { IRecordHistoryEntry } from '@finny/shared';

import type { IHistoryPage, IHistoryRange, IPaginatedResponse } from '@/lib';

/** Both boxes empty, as a history opens: every change shows. */
export const EMPTY_HISTORY_RANGE: IHistoryRange = { from: null, to: null };

/** How many changes show at first, and how many more "Xem thêm" adds (FIN-21 UC-03, A1). */
const HISTORY_PAGE_SIZE = 20;

const FIRST_PAGE: IHistoryPage = { page: 1, limit: HISTORY_PAGE_SIZE };

/** A page of any history: its next pages are asked for by the id of the first entry. */
type THistoryAnswer = IPaginatedResponse<Pick<IRecordHistoryEntry, 'id'>>;

/**
 * The older page after `last`. Every page after the first is cut out of what was there when the
 * first was read: a change written since would push the rows down, and one would show twice.
 */
const getNextPageParam = (
  { meta }: THistoryAnswer,
  [first]: THistoryAnswer[],
): IHistoryPage | undefined =>
  meta.page < meta.totalPages
    ? { page: meta.page + 1, limit: HISTORY_PAGE_SIZE, upTo: first?.items[0]?.id }
    : undefined;

/**
 * For the `infiniteQueryOptions` of a history. It is read again each time it is opened, and what
 * was read is dropped when it closes: someone else may have changed the record since, or the right
 * to see its history may be gone.
 */
export const HISTORY_PAGES = {
  initialPageParam: FIRST_PAGE,
  getNextPageParam,
  staleTime: 0,
  gcTime: 0,
};
