import { queryOptions } from '@tanstack/react-query';

import { KEPT_AFTER_WRITE } from '@/lib';

import { getLarkPauseWarning, getNotice, getNoticeFilters, getNotices, openNotice } from './api';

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
  opening: (id: string) => [...noticeKeys.all, 'opening', id] as const,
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

/**
 * One press of "Mở trong Finny": asked once for each notice, whatever remounts the page, since the
 * answer leads the page on.
 */
export const noticeOpeningOptions = (id: string) =>
  queryOptions({
    queryKey: noticeKeys.opening(id),
    queryFn: async () => openNotice(id),
    staleTime: Infinity,
    meta: KEPT_AFTER_WRITE,
    gcTime: 0,
    retry: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
