import { queryOptions } from '@tanstack/react-query';

import { getLarkPauseWarning, getNotice, getNoticeFilters, getNotices } from './api';

import type { INoticeListQuery } from '@finny/shared';

export const noticeKeys = {
  all: ['notices'] as const,
  lists: () => [...noticeKeys.all, 'list'] as const,
  list: (filter: INoticeListQuery) => [...noticeKeys.lists(), filter] as const,
  filters: () => [...noticeKeys.all, 'filters'] as const,
  details: () => [...noticeKeys.all, 'detail'] as const,
  detail: (id: string) => [...noticeKeys.details(), id] as const,
  pauseWarning: () => [...noticeKeys.all, 'pause-warning'] as const,
  resendBatch: () => [...noticeKeys.all, 'resend-batch'] as const,
};

export const noticeListOptions = (filter: INoticeListQuery) =>
  queryOptions({ queryKey: noticeKeys.list(filter), queryFn: async () => getNotices(filter) });

export const noticeFiltersOptions = queryOptions({
  queryKey: noticeKeys.filters(),
  queryFn: getNoticeFilters,
});

/** Read afresh each time a row is opened: the queue or someone else may have sent the notice. */
export const noticeDetailOptions = (id: string) =>
  queryOptions({
    queryKey: noticeKeys.detail(id),
    queryFn: async () => getNotice(id),
    staleTime: 0,
  });

export const larkPauseWarningOptions = queryOptions({
  queryKey: noticeKeys.pauseWarning(),
  queryFn: getLarkPauseWarning,
});
