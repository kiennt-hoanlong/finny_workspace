import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { deleteFiscalYear } from './api';
import { SELECTED_FISCAL_YEAR_PARAM } from './config';
import {
  fiscalYearDefaultsOptions,
  fiscalYearDetailOptions,
  fiscalYearListOptions,
  fiscalYearPeriodsOptions,
  STALE_AFTER_WRITE,
} from './queries';
import { fiscalYearPageSearchParams, toFiscalYearFilter } from './search-params';

import type { IFiscalYearListFilter } from '@finny/shared';

export const useFiscalYearPageParams = () => useQueryStates(fiscalYearPageSearchParams);

/** The filter the page shows, read from the URL. */
export const useFiscalYearFilter = (): IFiscalYearListFilter =>
  toFiscalYearFilter(useFiscalYearPageParams()[0]);

export const useFiscalYearListQuery = (filter: IFiscalYearListFilter) =>
  useQuery(fiscalYearListOptions(filter));

/** What a form opens with; read while the form is open only. */
export const useFiscalYearDefaultsQuery = () => useQuery(fiscalYearDefaultsOptions());

export const useFiscalYearQuery = (id: string) => useQuery(fiscalYearDetailOptions(id));

export const useFiscalYearPeriodsQuery = (id: string) => useQuery(fiscalYearPeriodsOptions(id));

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
