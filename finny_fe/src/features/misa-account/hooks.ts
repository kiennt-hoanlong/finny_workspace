import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { accountListOptions } from '@/features/account';
import { refreshAfterWrite } from '@/lib';

import { exportMisaAccounts, recordMisaAccountExport, updateMisaAccount } from './api';
import { MISA_ACCOUNT_PARAMS } from './config';
import { getFinnyAccountChoices } from './misa-account-view';
import { misaAccountKeys, misaAccountListOptions } from './queries';
import { misaAccountPageSearchParams } from './search-params';

import type { IMisaAccount, IMisaAccountListFilter } from '@finny/shared';

import type { TMisaAccountColumn } from './config';

const { search, show, sort, direction, page, selected } = MISA_ACCOUNT_PARAMS;

export const useMisaAccountListQuery = () => useQuery(misaAccountListOptions());

/**
 * Bước 3: read again each time the dialog opens, since others change the chart. Asked even offline,
 * as the list is, so the dialog says the network failed.
 */
export const useFinnyAccountChoicesQuery = () =>
  useQuery({
    ...accountListOptions({ isPostable: true, postingLocked: false }),
    select: getFinnyAccountChoices,
    staleTime: 0,
    networkMode: 'always',
  });

/** The filter, order, page and selected row of the list, kept in the URL. */
export const useMisaAccountPageParams = () => {
  const [params, setParams] = useQueryStates(misaAccountPageSearchParams);
  const filter: Required<IMisaAccountListFilter> = { q: params[search], show: params[show] };
  // A new filter or order starts at page one, wherever the selected row is.
  const setFilter = (next: Partial<IMisaAccountListFilter>): void => {
    void setParams({
      ...(next.q === undefined ? {} : { [search]: next.q }),
      ...(next.show === undefined ? {} : { [show]: next.show }),
      [page]: 1,
    });
  };
  /** Pressed once, up; again, down (2.3 dòng 7). */
  const sortBy = (column: TMisaAccountColumn): void => {
    const isUp = params[sort] === column && params[direction] === 'asc';
    void setParams({ [sort]: column, [direction]: isUp ? 'desc' : 'asc', [page]: 1 });
  };
  return {
    filter,
    setFilter,
    sort: params[sort],
    direction: params[direction],
    sortBy,
    askedPage: params[page],
    setPage: (next: number): void => {
      void setParams({ [page]: next });
    },
    selectedId: params[selected],
    // The page is dropped so the list turns to the page of the row selected.
    select: (id: string | null): void => {
      void setParams({ [selected]: id, [page]: null });
    },
  };
};

/** Tells the row saved, and the whole lookup as it is now. */
export type TMisaAccountSaved = (saved: IMisaAccount, lookup: IMisaAccount[]) => void;

/**
 * "Lưu" (bước 4). What was saved goes in the lookup on screen first, which stays right when reading
 * it again fails; then it is read again, before `onSaved` runs. `onSaved` lives here: TanStack drops
 * the callbacks of `mutate` once its component is gone.
 */
export const useUpdateMisaAccountMutation = (onSaved: TMisaAccountSaved) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateMisaAccount,
    onSuccess: async (saved) => {
      const { queryKey } = misaAccountListOptions();
      queryClient.setQueryData(queryKey, (rows) =>
        rows?.map((row) => (row.id === saved.id ? saved : row)),
      );
      await refreshAfterWrite(queryClient, [misaAccountKeys.all]);
      onSaved(saved, queryClient.getQueryData(queryKey) ?? [saved]);
    },
  });
};

export const useExportMisaAccountsMutation = () => useMutation({ mutationFn: exportMisaAccounts });

export const useRecordMisaAccountExportMutation = () =>
  useMutation({ mutationFn: recordMisaAccountExport });
