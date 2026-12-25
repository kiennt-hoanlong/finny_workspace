import type { IRecordHistoryEntry } from '@finny/shared';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';

import type { IPaginatedResponse } from '@/lib';

/** What a feature's own `use…HistoryQuery` answers: the pages read so far. */
export type THistoryQuery = Pick<
  UseInfiniteQueryResult<InfiniteData<IPaginatedResponse<IRecordHistoryEntry>>>,
  | 'data'
  | 'error'
  | 'status'
  | 'fetchStatus'
  | 'refetch'
  | 'hasNextPage'
  | 'isFetchingNextPage'
  | 'isFetchNextPageError'
  | 'fetchNextPage'
>;

/** The words of a row that depend on the kind of record: the feature that owns it writes them. */
export interface IHistoryEntryText {
  change: string;
  before: string;
  after: string;
}
