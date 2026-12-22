import { apiClient, emptyResponseSchema } from '@/lib';

import { expenseItemListSchema, expenseItemSchema } from './schemas';

import type { IExpenseItem, ISaveExpenseItemInput } from '@finny/shared';

import type { IUpdateExpenseItemVariables, TExpenseItemStatusAction } from './types';

const EXPENSE_ITEMS = '/expense-items';

const itemPath = (id: string): string => `${EXPENSE_ITEMS}/${encodeURIComponent(id)}`;

/** Every group and item of the group, by code (UC 4.8 bước 1). */
export const getExpenseItems = async (signal?: AbortSignal): Promise<IExpenseItem[]> =>
  apiClient(EXPENSE_ITEMS, expenseItemListSchema, { signal });

export const getExpenseItem = async (id: string, signal?: AbortSignal): Promise<IExpenseItem> =>
  apiClient(itemPath(id), expenseItemSchema, { signal });

export const createExpenseItem = async (input: ISaveExpenseItemInput): Promise<IExpenseItem> =>
  apiClient(EXPENSE_ITEMS, expenseItemSchema, { method: 'POST', body: JSON.stringify(input) });

export const updateExpenseItem = async ({
  id,
  input,
}: IUpdateExpenseItemVariables): Promise<IExpenseItem> =>
  apiClient(itemPath(id), expenseItemSchema, { method: 'PATCH', body: JSON.stringify(input) });

/** "Kích hoạt", "Ngừng dùng", "Dùng lại" (UC 4.9). */
export const changeExpenseItemStatus = async ({
  id,
  action,
}: {
  id: string;
  action: TExpenseItemStatusAction;
}): Promise<IExpenseItem> =>
  apiClient(`${itemPath(id)}/${action}`, expenseItemSchema, { method: 'POST' });

export const deleteExpenseItem = async (id: string): Promise<void> =>
  apiClient(itemPath(id), emptyResponseSchema, { method: 'DELETE' });
