import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { KEPT_AFTER_WRITE } from '@/lib';

import {
  getFiscalYear,
  getFiscalYearDefaults,
  getFiscalYearPeriods,
  getFiscalYears,
  getPeriodHistory,
  getPeriodLockPreview,
} from './api';

import type { IAccountingPeriodListFilter, IFiscalYearListFilter } from '@finny/shared';

export const fiscalYearKeys = {
  all: ['fiscal-years'] as const,
  lists: () => [...fiscalYearKeys.all, 'list'] as const,
  list: (filter: IFiscalYearListFilter) => [...fiscalYearKeys.lists(), filter] as const,
  defaults: () => [...fiscalYearKeys.all, 'defaults'] as const,
  details: () => [...fiscalYearKeys.all, 'detail'] as const,
  detail: (id: string) => [...fiscalYearKeys.details(), id] as const,
  periods: (id: string, filter: IAccountingPeriodListFilter) =>
    [...fiscalYearKeys.detail(id), 'periods', filter] as const,
};

/** A period's own reads: what "Khóa kỳ" opens with and its history. */
export const periodKeys = {
  all: ['accounting-periods'] as const,
  lockPreview: (id: string) => [...periodKeys.all, id, 'lock-preview'] as const,
  history: (id: string) => [...periodKeys.all, id, 'history'] as const,
};

/** The years under a filter; the rows on screen stay while the next filter loads. */
export const fiscalYearListOptions = (filter: IFiscalYearListFilter) =>
  queryOptions({
    queryKey: fiscalYearKeys.list(filter),
    queryFn: async ({ signal }) => getFiscalYears(filter, signal),
    placeholderData: keepPreviousData,
  });

/** Read each time a form opens: the next year follows what others opened or deleted since. */
export const fiscalYearDefaultsOptions = () =>
  queryOptions({
    queryKey: fiscalYearKeys.defaults(),
    queryFn: async ({ signal }) => getFiscalYearDefaults(signal),
    // The open form must not change under the user (`STALE_AFTER_WRITE`).
    meta: KEPT_AFTER_WRITE,
    staleTime: 0,
    gcTime: 0,
  });

export const fiscalYearDetailOptions = (id: string) =>
  queryOptions({
    queryKey: fiscalYearKeys.detail(id),
    queryFn: async ({ signal }) => getFiscalYear(id, signal),
  });

/** The periods under a filter; the rows on screen stay while the next filter loads. */
export const fiscalYearPeriodsOptions = (id: string, filter: IAccountingPeriodListFilter) =>
  queryOptions({
    queryKey: fiscalYearKeys.periods(id, filter),
    queryFn: async ({ signal }) => getFiscalYearPeriods(id, filter, signal),
    placeholderData: keepPreviousData,
  });

/** The conditions are checked again each time the dialog opens: never from the cache. */
export const periodLockPreviewOptions = (id: string) =>
  queryOptions({
    queryKey: periodKeys.lockPreview(id),
    queryFn: async ({ signal }) => getPeriodLockPreview(id, signal),
    staleTime: 0,
    gcTime: 0,
    // The preview runs a balance reconciliation: once each time the dialog opens, never again
    // on its own (focus, reconnection, a failed try).
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });

export const periodHistoryOptions = (id: string) =>
  queryOptions({
    queryKey: periodKeys.history(id),
    queryFn: async ({ signal }) => getPeriodHistory(id, signal),
    staleTime: 0,
  });

/**
 * What a write makes stale: the lists, and each year with its periods. The defaults of a form are
 * left alone: they are read when a form opens, and the open form must not change under the user.
 */
export const STALE_AFTER_WRITE = [
  fiscalYearKeys.lists(),
  fiscalYearKeys.details(),
  periodKeys.all,
] as const;
