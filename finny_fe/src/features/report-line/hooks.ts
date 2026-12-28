import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { accountListOptions } from '@/features/account';
import { refreshAfterWrite } from '@/lib';

import { createReportLineAccount, deleteReportLineAccount, updateReportLineAccount } from './api';
import { SELECTED_REPORT_LINE_PARAM } from './config';
import { reportLineAccountsOptions, reportLineKeys, reportLineListOptions } from './queries';
import { reportLinePageSearchParams } from './search-params';

import type { EReportTemplate, IReportLine, IReportLineAccount } from '@finny/shared';

export const useReportLinePageParams = () => useQueryStates(reportLinePageSearchParams);

export const useReportLineListQuery = (template: EReportTemplate) =>
  useQuery(reportLineListOptions(template));

export const useReportLineAccountsQuery = (lineId: string) =>
  useQuery(reportLineAccountsOptions(lineId));

/** The line whose rows are open, by its code in the URL; a code not on the statement opens none. */
export const useSelectedReportLine = (lines: readonly IReportLine[]) => {
  const [params, setParams] = useReportLinePageParams();
  const code = params[SELECTED_REPORT_LINE_PARAM];
  return {
    selected: lines.find((line) => line.code === code),
    select: (line: IReportLine): void => {
      void setParams({ [SELECTED_REPORT_LINE_PARAM]: line.code });
    },
  };
};

/** The chart at the working company, for the selects of the form (QT-04). */
export const useAccountsQuery = () => useQuery(accountListOptions({}));

/**
 * A write on the rows of a line, then the rows and the counts read again before `onDone` runs.
 * `onDone` lives here, not in `mutate`: TanStack drops the callbacks of `mutate` once its component
 * is gone.
 */
const useReportLineWrite = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onDone: (data: TData) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (data) => {
      await refreshAfterWrite(queryClient, [reportLineKeys.all]);
      onDone(data);
    },
  });
};

export const useCreateReportLineAccountMutation = (onDone: (saved: IReportLineAccount) => void) =>
  useReportLineWrite(createReportLineAccount, onDone);

export const useUpdateReportLineAccountMutation = (onDone: (saved: IReportLineAccount) => void) =>
  useReportLineWrite(updateReportLineAccount, onDone);

export const useDeleteReportLineAccountMutation = (onDone: () => void) =>
  useReportLineWrite(deleteReportLineAccount, onDone);
