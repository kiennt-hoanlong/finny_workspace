import { EVoucherTypeStatusFilter } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { accountListOptions } from '@/features/account';
import { voucherTypeListOptions } from '@/features/voucher-type';
import { refreshAfterWrite } from '@/lib';

import {
  createDefaultAccount,
  deactivateDefaultAccount,
  reactivateDefaultAccount,
  updateDefaultAccount,
} from './api';
import { SELECTED_DEFAULT_ACCOUNT_PARAM } from './config';
import { getFiltersShowing } from './default-account-view';
import { defaultAccountKeys, defaultAccountListOptions } from './queries';
import { defaultAccountPageSearchParams, toDefaultAccountQuery } from './search-params';

import type { IDefaultAccount } from '@finny/shared';

export const useDefaultAccountPageParams = () => useQueryStates(defaultAccountPageSearchParams);

export const useDefaultAccountListQuery = () =>
  useQuery(defaultAccountListOptions(toDefaultAccountQuery(useDefaultAccountPageParams()[0])));

/** The row marked on the list after a write (QT-93 a), kept in sight under the filters. */
export const useSelectedDefaultAccount = () => {
  const [params, setParams] = useDefaultAccountPageParams();
  const show = (row: IDefaultAccount): void => {
    void setParams(getFiltersShowing(row, params));
  };
  return { selectedId: params[SELECTED_DEFAULT_ACCOUNT_PARAM], show };
};

/** All voucher types, for the filter: a stopped one still names its rows. */
export const useVoucherTypeFilterQuery = () =>
  useQuery(voucherTypeListOptions({ status: EVoucherTypeStatusFilter.All }));

/** The voucher types a row may be given anew (QT-02 b). */
export const useActiveVoucherTypesQuery = () =>
  useQuery(voucherTypeListOptions({ status: EVoucherTypeStatusFilter.Active }));

/** The active accounts at the working company: the shared ones and its own (QT-04). */
export const useAccountChoicesQuery = () => useQuery(accountListOptions({}));

/**
 * A write on the rows, then the rows read again before `onDone` runs. `onDone` lives here, not in
 * `mutate`: TanStack drops the callbacks of `mutate` once its component is gone.
 */
const useDefaultAccountWrite = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<IDefaultAccount>,
  onDone: (saved: IDefaultAccount) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (saved) => {
      await refreshAfterWrite(queryClient, [defaultAccountKeys.all]);
      onDone(saved);
    },
  });
};

export const useCreateDefaultAccountMutation = (onDone: (saved: IDefaultAccount) => void) =>
  useDefaultAccountWrite(createDefaultAccount, onDone);

export const useUpdateDefaultAccountMutation = (onDone: (saved: IDefaultAccount) => void) =>
  useDefaultAccountWrite(updateDefaultAccount, onDone);

export const useDeactivateDefaultAccountMutation = (onDone: (saved: IDefaultAccount) => void) =>
  useDefaultAccountWrite(deactivateDefaultAccount, onDone);

export const useReactivateDefaultAccountMutation = (onDone: (saved: IDefaultAccount) => void) =>
  useDefaultAccountWrite(reactivateDefaultAccount, onDone);
