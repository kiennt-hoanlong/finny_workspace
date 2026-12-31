import type { IRecordHistoryChange, IRecordHistoryEntry } from '@finny/shared';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';

import type { IPaginatedResponse } from '@/lib';

/** What a feature's own `use…HistoryQuery` answers: the pages read so far. */
export type THistoryQuery = Pick<
  UseInfiniteQueryResult<InfiniteData<IPaginatedResponse<IRecordHistoryEntry>>>,
  | 'data'
  | 'error'
  | 'fetchStatus'
  | 'refetch'
  | 'hasNextPage'
  | 'isFetchingNextPage'
  | 'isFetchNextPageError'
  | 'fetchNextPage'
>;

/** The words of a change that depend on the kind of record: the feature that owns it writes them. */
export interface IHistoryEntryText {
  change: string;
  before: string;
  after: string;
}

/** How a feature words one change of a milestone of its records. */
export type TFormatHistoryChange = (change: IRecordHistoryChange) => IHistoryEntryText;

/** The name on screen of a value a line stores under `key`, for a record without a table of fields. */
export type TFormatHistoryKey = (key: string) => string;

/** The record of an audit line: what its history is asked by. */
export interface IAuditHistoryTarget {
  /** A value of `EAuditObjectType`. */
  objectType: string;
  objectId: string;
}
