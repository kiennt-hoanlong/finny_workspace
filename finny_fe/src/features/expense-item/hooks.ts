import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { accountListOptions } from '@/features/account';
import { refreshAfterWrite } from '@/lib';

import {
  changeExpenseItemStatus,
  createExpenseItem,
  deleteExpenseItem,
  updateExpenseItem,
} from './api';
import { EXPENSE_ITEM_PARAMS } from './config';
import { getSharedAccountChoices } from './expense-item-view';
import { expenseItemDetailOptions, expenseItemKeys, expenseItemListOptions } from './queries';
import { expenseItemPageSearchParams } from './search-params';

import type { IExpenseItem } from '@finny/shared';

import type { IAccountChoice, IExpenseFilter, IExpensePlace } from './expense-item-view';

export const useExpenseItemListQuery = () => useQuery(expenseItemListOptions());

export const useExpenseItemQuery = (id: string) => useQuery(expenseItemDetailOptions(id));

/**
 * Bảng 4.8a dòng 7 (QT-04, QT-02 b): the active shared accounts for "Tài khoản chi phí gợi ý",
 * and the one the item edited already has.
 */
export const useSharedAccountChoicesQuery = (kept: IAccountChoice | null) =>
  useQuery({
    ...accountListOptions({}),
    select: (accounts) => getSharedAccountChoices(accounts, kept),
  });

/** The filters of the tree and the row selected after a write (QT-93 a), kept in the URL. */
export const useExpenseItemPageParams = () => {
  const [params, setParams] = useQueryStates(expenseItemPageSearchParams);
  const filter: IExpenseFilter = {
    search: params[EXPENSE_ITEM_PARAMS.search],
    status: params[EXPENSE_ITEM_PARAMS.status],
    nature: params[EXPENSE_ITEM_PARAMS.nature],
    deductible: params[EXPENSE_ITEM_PARAMS.deductible],
  };
  const setFilter = ({ search, ...choices }: Partial<IExpenseFilter>): void => {
    void setParams({
      ...choices,
      ...(search === undefined ? {} : { [EXPENSE_ITEM_PARAMS.search]: search }),
    });
  };
  const select = (id: string | null): void => {
    void setParams({ [EXPENSE_ITEM_PARAMS.selected]: id });
  };
  const goTo = ({ status, selected }: IExpensePlace): void => {
    void setParams({
      [EXPENSE_ITEM_PARAMS.status]: status,
      [EXPENSE_ITEM_PARAMS.selected]: selected,
    });
  };
  return { filter, setFilter, selectedId: params[EXPENSE_ITEM_PARAMS.selected], select, goTo };
};

/**
 * A write on the expense items, then the catalogue read again before `onDone` runs. `onDone`
 * lives here, not in `mutate`: TanStack drops the callbacks of `mutate` once its component is gone.
 */
const useExpenseItemWrite = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onDone: (data: TData, variables: TVariables) => void,
  getGoneKey?: (variables: TVariables) => readonly unknown[],
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (data, variables) => {
      // A deleted item is not read again: its 404 would take the page away before `onDone` leaves it.
      await refreshAfterWrite(queryClient, [expenseItemKeys.all], getGoneKey?.(variables));
      onDone(data, variables);
    },
  });
};

export const useCreateExpenseItemMutation = (onDone: (saved: IExpenseItem) => void) =>
  useExpenseItemWrite(createExpenseItem, onDone);

export const useUpdateExpenseItemMutation = (onDone: (saved: IExpenseItem) => void) =>
  useExpenseItemWrite(updateExpenseItem, onDone);

export const useExpenseItemStatusMutation = (onDone: (saved: IExpenseItem) => void) =>
  useExpenseItemWrite(changeExpenseItemStatus, onDone);

export const useDeleteExpenseItemMutation = (onDone: () => void) =>
  useExpenseItemWrite(deleteExpenseItem, onDone, (id: string) => expenseItemKeys.detail(id));
