import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { deleteFiscalYear } from './api';
import { SELECTED_FISCAL_YEAR_PARAM, SELECTED_PERIOD_PARAM } from './config';
import {
  fiscalYearDefaultsOptions,
  fiscalYearDetailOptions,
  fiscalYearListOptions,
  fiscalYearPeriodsOptions,
  periodHistoryOptions,
  periodLockPreviewOptions,
  STALE_AFTER_WRITE,
} from './queries';
import {
  FISCAL_YEAR_STATUS_ALL,
  fiscalYearPageSearchParams,
  periodPageSearchParams,
  toFiscalYearFilter,
  toPeriodFilter,
} from './search-params';

import type {
  IAccountingPeriodListFilter,
  IAccountingPeriodListItem,
  IFiscalYearListFilter,
} from '@finny/shared';

export const useFiscalYearPageParams = () => useQueryStates(fiscalYearPageSearchParams);

/** The filter the page shows, read from the URL. */
export const useFiscalYearFilter = (): IFiscalYearListFilter =>
  toFiscalYearFilter(useFiscalYearPageParams()[0]);

export const useFiscalYearListQuery = (filter: IFiscalYearListFilter) =>
  useQuery(fiscalYearListOptions(filter));

/** What a form opens with; read while the form is open only. */
export const useFiscalYearDefaultsQuery = () => useQuery(fiscalYearDefaultsOptions());

export const useFiscalYearQuery = (id: string) => useQuery(fiscalYearDetailOptions(id));

export const usePeriodPageParams = () => useQueryStates(periodPageSearchParams);

/** The filter the list of periods shows, read from the URL ("Đang mở" by default). */
export const usePeriodFilter = (): IAccountingPeriodListFilter =>
  toPeriodFilter(usePeriodPageParams()[0]);

export const useFiscalYearPeriodsQuery = (id: string, filter: IAccountingPeriodListFilter) =>
  useQuery(fiscalYearPeriodsOptions(id, filter));

/**
 * The period marked on the list after a lock or a reopening (QT-93 a), kept in the URL. A period
 * the status filter no longer keeps brings the filter to its new status, so it stays in view.
 */
export const useSelectedPeriod = () => {
  const [params, setParams] = usePeriodPageParams();
  const select = ({ id, status }: Pick<IAccountingPeriodListItem, 'id' | 'status'>): void => {
    const isKept = params.status === FISCAL_YEAR_STATUS_ALL || params.status === status;
    void setParams({ [SELECTED_PERIOD_PARAM]: id, ...(isKept ? {} : { status }) });
  };
  return { selectedId: params[SELECTED_PERIOD_PARAM], select };
};

export const usePeriodLockPreviewQuery = (id: string) => useQuery(periodLockPreviewOptions(id));

export const usePeriodHistoryQuery = (id: string) => useQuery(periodHistoryOptions(id));

/** What a write on a year or a period makes stale; resolves once it is read again. */
export const useRefreshFiscalYears = () => {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all(
      STALE_AFTER_WRITE.map(async (queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  };
};

/** The year marked on the list after a write (QT-93 a, b), kept in the URL. */
export const useSelectedFiscalYear = () => {
  const [params, setParams] = useFiscalYearPageParams();
  const select = (id: string | null): void => {
    void setParams({ [SELECTED_FISCAL_YEAR_PARAM]: id });
  };
  return { selectedId: params[SELECTED_FISCAL_YEAR_PARAM], select };
};

/**
 * `onDone` runs once the list is read again. It lives here, not in `mutate`: TanStack drops the
 * callbacks of `mutate` when the component that called it is gone.
 */
export const useDeleteFiscalYearMutation = (onDone: () => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteFiscalYear,
    onSuccess: async () => {
      await Promise.all(
        STALE_AFTER_WRITE.map(async (queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      onDone();
    },
  });
};
