import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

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

/** The account whose detail is open, kept in the URL; an id not on the tree selects nothing. */
export const useSelectedAccount = (rows: readonly IAccountView[]) => {
  const [params, setParams] = useAccountPageParams();
  const selectedId = params[SELECTED_ACCOUNT_PARAM];
  const select = (id: string | null): void => {
    void setParams({ [SELECTED_ACCOUNT_PARAM]: id });
  };
  return { selected: rows.find(({ id }) => id === selectedId), select };
};

/**
 * Every write changes the tree and "Được hạch toán" of other rows: the whole chart is read again.
 * `onDone` runs once it is read. It lives here, not in `mutate`: the account may have left the
 * tree by then and taken its buttons with it, and TanStack drops the callbacks of `mutate` once
 * the component that called it is gone.
 */
const useAccountWrite = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  onDone?: () => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: accountKeys.all });
      onDone?.();
    },
  });
};

export const useCreateAccountMutation = () => useAccountWrite(createAccount);

export const useUpdateAccountMutation = () => useAccountWrite(updateAccount);

export const useDeactivateAccountMutation = (onDone: () => void) =>
  useAccountWrite(deactivateAccount, onDone);

export const useReactivateAccountMutation = (onDone: () => void) =>
  useAccountWrite(reactivateAccount, onDone);

export const useDeleteAccountMutation = (onDone: () => void) =>
  useAccountWrite(deleteAccount, onDone);

/** Reads nothing back: an export changes no account. */
export const useExportAccountsMutation = () => useMutation({ mutationFn: exportAccounts });

export const useRecordAccountExportMutation = () =>
  useMutation({ mutationFn: recordAccountExport });
