import { useState } from 'react';

import { ECatalogStatusFilter } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { refreshAfterWrite } from '@/lib';

import {
  createAccount,
  deactivateAccount,
  deleteAccount,
  exportAccounts,
  reactivateAccount,
  recordAccountExport,
  updateAccount,
} from './api';
import { SELECTED_ACCOUNT_PARAM } from './config';
import {
  accountDetailOptions,
  accountHistoryOptions,
  accountKeys,
  accountListOptions,
} from './queries';
import { accountPageSearchParams, toAccountFilter } from './search-params';

import type { IAccountListFilter, IAccountView } from '@finny/shared';

export const useAccountPageParams = () => useQueryStates(accountPageSearchParams);

/** The filter the page shows, read from the URL. */
export const useAccountFilter = (): IAccountListFilter =>
  toAccountFilter(useAccountPageParams()[0]);

export const useAccountListQuery = (filter: IAccountListFilter) =>
  useQuery(accountListOptions(filter));

/** The parent of an account, read on its own: a filter may hide it from the tree (QT-08). */
export const useAccountParentQuery = (parentId: string | null) =>
  useQuery({ ...accountDetailOptions(parentId ?? ''), enabled: parentId !== null });

export const useAccountHistoryQuery = (id: string) => useQuery(accountHistoryOptions(id));

/**
 * The account whose detail is open, kept in the URL; an id not on the tree selects nothing. But for
 * the one held while a form on it is open: the tree may be read again without it (deleted, or
 * filtered out), and what was typed must not go with it (mục 2.3 dòng 6).
 */
export const useSelectedAccount = (rows: readonly IAccountView[]) => {
  const [params, setParams] = useAccountPageParams();
  const selectedId = params[SELECTED_ACCOUNT_PARAM];
  const [held, hold] = useState<IAccountView | null>(null);
  const select = (id: string | null): void => {
    void setParams({ [SELECTED_ACCOUNT_PARAM]: id });
  };
  /**
   * An account whose status changed: a filter that would hide it moves to its new status (QT-93 a).
   */
  const selectMoved = ({ id, status }: IAccountView): void => {
    const isShown = params.status === ECatalogStatusFilter.All || params.status === status;
    void setParams({ [SELECTED_ACCOUNT_PARAM]: id, ...(isShown ? {} : { status }) });
  };
  const selected =
    rows.find(({ id }) => id === selectedId) ?? (held?.id === selectedId ? held : undefined);
  return { selected, select, selectMoved, hold };
};

/**
 * Every write changes the tree and "Được hạch toán" of other rows: the whole chart is read again.
 * `onDone` runs once it is read. It lives here, not in `mutate`: the account may have left the
 * tree by then and taken its buttons with it, and TanStack drops the callbacks of `mutate` once
 * the component that called it is gone.
 */
const useAccountWrite = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  onDone?: (result: TResult) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (result) => {
      await refreshAfterWrite(queryClient, [accountKeys.all]);
      onDone?.(result);
    },
  });
};

export const useCreateAccountMutation = (onDone: (added: IAccountView) => void) =>
  useAccountWrite(createAccount, onDone);

export const useUpdateAccountMutation = (onDone: (saved: IAccountView) => void) =>
  useAccountWrite(updateAccount, onDone);

export const useDeactivateAccountMutation = (onDone: (moved: IAccountView) => void) =>
  useAccountWrite(deactivateAccount, onDone);

export const useReactivateAccountMutation = (onDone: (moved: IAccountView) => void) =>
  useAccountWrite(reactivateAccount, onDone);

export const useDeleteAccountMutation = (onDone: () => void) =>
  useAccountWrite(deleteAccount, onDone);

/** Reads nothing back: an export changes no account. */
export const useExportAccountsMutation = () => useMutation({ mutationFn: exportAccounts });

export const useRecordAccountExportMutation = () =>
  useMutation({ mutationFn: recordAccountExport });
