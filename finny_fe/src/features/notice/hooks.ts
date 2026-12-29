import {
  keepPreviousData,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { resendNotice } from './api';
import { RESEND_BATCH_POLL_MS } from './config';
import {
  larkPauseWarningOptions,
  noticeDetailOptions,
  noticeFiltersOptions,
  noticeKeys,
  noticeListOptions,
} from './queries';
import { noticeListSearchParams } from './search-params';

import type { INoticeListQuery } from '@finny/shared';

/** Search text, filters, order, page and open row of the list, kept in the URL. */
export const useNoticeListParams = () => useQueryStates(noticeListSearchParams);

/** A batch of "Gửi lại các dòng đã chọn" is under way on this screen. */
export const useIsResendBatchRunning = (): boolean =>
  useIsMutating({ mutationKey: noticeKeys.resendBatch() }) > 0;

/**
 * The previous page stays on screen while the next one loads. While a batch runs the page is read
 * again every so often, so each row changes as its notice is sent (UC-02 A2).
 */
export const useNoticesQuery = (filter: INoticeListQuery) => {
  const isBatchRunning = useIsResendBatchRunning();
  return useQuery({
    ...noticeListOptions(filter),
    placeholderData: keepPreviousData,
    refetchInterval: isBatchRunning ? RESEND_BATCH_POLL_MS : false,
  });
};

export const useNoticeFiltersQuery = () => useQuery(noticeFiltersOptions);

/** The details of the open row; asks nothing while no row is open. */
export const useNoticeQuery = (id: string | null) =>
  useQuery({ ...noticeDetailOptions(id ?? ''), enabled: id !== null });

/** The pause of every send through Lark, for the home page of an administrator. */
export const useLarkPauseWarningQuery = (isEnabled: boolean) =>
  useQuery({ ...larkPauseWarningOptions, enabled: isEnabled });

/** One press of "Gửi lại". Whatever the answer, the row, its details and the warning are read again. */
export const useResendNoticeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resendNotice,
    onSettled: async () => queryClient.invalidateQueries({ queryKey: noticeKeys.all }),
  });
};
