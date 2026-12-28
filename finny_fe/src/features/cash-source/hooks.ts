import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { refreshAfterWrite } from '@/lib';

import {
  changeCashSourceCustodian,
  checkCashSourceDeactivation,
  createCashSource,
  deactivateCashSource,
  deleteCashSource,
  getCashSourceAccountNumber,
  reactivateCashSource,
} from './api';
import { SELECTED_CASH_SOURCE_PARAM } from './config';
import { cashSourceFormOptions, cashSourceKeys, cashSourceListOptions } from './queries';
import { cashSourcePageSearchParams, toCashSourceQuery } from './search-params';

import type { ICashSourceQuery } from '@finny/shared';

export const useCashSourcePageParams = () => useQueryStates(cashSourcePageSearchParams);

/** The query the page shows, read from the URL. */
export const useCashSourceQuery = (): ICashSourceQuery =>
  toCashSourceQuery(useCashSourcePageParams()[0]);

export const useCashSourceListQuery = (query: ICashSourceQuery) =>
  useQuery(cashSourceListOptions(query));

export const useCashSourceOptionsQuery = () => useQuery(cashSourceFormOptions());

/** "Hiện": asked at each press; the number is forgotten with the row that shows it. */
export const useRevealAccountNumberMutation = () =>
  useMutation({ mutationFn: getCashSourceAccountNumber, gcTime: 0 });

/** The source marked on the list after a write (QT-93 a, b), kept in the URL. */
export const useSelectedCashSource = () => {
  const [params, setParams] = useCashSourcePageParams();
  const select = (id: string | null): void => {
    // The page is dropped so the list turns to the page of the row just written.
    void setParams({ [SELECTED_CASH_SOURCE_PARAM]: id, page: null });
  };
  return { selectedId: params[SELECTED_CASH_SOURCE_PARAM], select };
};

/** Reads the sources again after a write, here or on the screen of requests. */
export const useRefreshCashSources = () => {
  const queryClient = useQueryClient();
  return async () => refreshAfterWrite(queryClient, [cashSourceKeys.all]);
};

/** The writes that go to the CEO, as the send dialog calls them (it reads the list again). */
export const cashSourceSends = {
  create: createCashSource,
  custodian: changeCashSourceCustodian,
  deactivate: deactivateCashSource,
  reactivate: reactivateCashSource,
};

/** Asked before the send dialog of "Ngừng dùng" opens (3a). */
export const useCheckDeactivationMutation = () =>
  useMutation({ mutationFn: checkCashSourceDeactivation });

/** "Xóa" (luồng sửa bước 4); `onDone` once the list is read again. */
export const useDeleteCashSourceMutation = (onDone: () => void) => {
  const refresh = useRefreshCashSources();
  return useMutation({
    mutationFn: deleteCashSource,
    onSuccess: async () => {
      await refresh();
      onDone();
    },
  });
};
