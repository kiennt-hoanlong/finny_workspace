import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { getFiscalYear, getFiscalYearDefaults, getFiscalYearPeriods, getFiscalYears } from './api';

import type { IFiscalYearListFilter } from '@finny/shared';

export const fiscalYearKeys = {
  all: ['fiscal-years'] as const,
  lists: () => [...fiscalYearKeys.all, 'list'] as const,
  list: (filter: IFiscalYearListFilter) => [...fiscalYearKeys.lists(), filter] as const,
  defaults: () => [...fiscalYearKeys.all, 'defaults'] as const,
  details: () => [...fiscalYearKeys.all, 'detail'] as const,
  detail: (id: string) => [...fiscalYearKeys.details(), id] as const,
  periods: (id: string) => [...fiscalYearKeys.detail(id), 'periods'] as const,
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
    staleTime: 0,
    gcTime: 0,
  });

export const fiscalYearDetailOptions = (id: string) =>
  queryOptions({
    queryKey: fiscalYearKeys.detail(id),
    queryFn: async ({ signal }) => getFiscalYear(id, signal),
  });

export const fiscalYearPeriodsOptions = (id: string) =>
  queryOptions({
    queryKey: fiscalYearKeys.periods(id),
    queryFn: async ({ signal }) => getFiscalYearPeriods(id, signal),
  });

/**
 * What a write makes stale: the lists, and each year with its periods. The defaults of a form are
 * left alone: they are read when a form opens, and the open form must not change under the user.
 */
export const STALE_AFTER_WRITE = [fiscalYearKeys.lists(), fiscalYearKeys.details()] as const;
