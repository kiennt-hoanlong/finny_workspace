import { queryOptions } from '@tanstack/react-query';

import { getExpenseItem, getExpenseItems } from './api';

export const expenseItemKeys = {
  all: ['expense-items'] as const,
  list: () => [...expenseItemKeys.all, 'list'] as const,
  detail: (id: string) => [...expenseItemKeys.all, 'detail', id] as const,
};

/** The whole catalogue: the tree filters and exports it in the browser (UC 4.8 bước 1). */
export const expenseItemListOptions = () =>
  queryOptions({
    queryKey: expenseItemKeys.list(),
    queryFn: async ({ signal }) => getExpenseItems(signal),
  });

export const expenseItemDetailOptions = (id: string) =>
  queryOptions({
    queryKey: expenseItemKeys.detail(id),
    queryFn: async ({ signal }) => getExpenseItem(id, signal),
  });
