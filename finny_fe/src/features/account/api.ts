import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';

import { recordHistoryPageSchema } from '@/features/department';
import { apiClient, emptyResponseSchema } from '@/lib';

import { accountExportSchema, accountListSchema, accountSchema } from './schemas';
import { composeAccountQueryString } from './search-params';

import type {
  IAccountExport,
  IAccountListFilter,
  IAccountView,
  ICreateAccountInput,
  IRecordHistoryEntry,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type { IUpdateAccountVariables } from './types';

const accountPath = (id: string): string => `/accounts/${encodeURIComponent(id)}`;

/** The chart of the working company under the filters, by code (UC 4.1 bước 1 to 4). */
export const getAccounts = async (
  filter: IAccountListFilter,
  signal?: AbortSignal,
): Promise<IAccountView[]> =>
  apiClient(`/accounts${composeAccountQueryString(filter)}`, accountListSchema, { signal });

/** One account the working company sees, whatever the filters on screen. */
export const getAccount = async (id: string, signal?: AbortSignal): Promise<IAccountView> =>
  apiClient(accountPath(id), accountSchema, { signal });

/** The newest changes of an account, first page (UC 4.1 bước 5). */
export const getAccountHistory = async (
  id: string,
  signal?: AbortSignal,
): Promise<IPaginatedResponse<IRecordHistoryEntry>> =>
  apiClient(
    `${accountPath(id)}/history?page=1&limit=${ADMIN_LIST_PAGE_SIZE}`,
    recordHistoryPageSchema,
    {
      signal,
    },
  );

/** UC 4.1 bước 6: the rows of the file. The audit line comes with `recordAccountExport`. */
export const exportAccounts = async (filter: IAccountListFilter): Promise<IAccountExport> =>
  apiClient(`/accounts/export${composeAccountQueryString(filter)}`, accountExportSchema, {
    method: 'POST',
    body: '{}',
  });

/** The file is written: one line of the audit log, so it is never sent again on its own. */
export const recordAccountExport = async (filter: IAccountListFilter): Promise<void> =>
  apiClient(`/accounts/export/done${composeAccountQueryString(filter)}`, emptyResponseSchema, {
    method: 'POST',
    body: '{}',
  });

export const createAccount = async (input: ICreateAccountInput): Promise<IAccountView> =>
  apiClient('/accounts', accountSchema, { method: 'POST', body: JSON.stringify(input) });

export const updateAccount = async ({
  id,
  input,
}: IUpdateAccountVariables): Promise<IAccountView> =>
  apiClient(accountPath(id), accountSchema, { method: 'PATCH', body: JSON.stringify(input) });

export const deactivateAccount = async (id: string): Promise<IAccountView> =>
  apiClient(`${accountPath(id)}/deactivate`, accountSchema, { method: 'POST', body: '{}' });

export const reactivateAccount = async (id: string): Promise<IAccountView> =>
  apiClient(`${accountPath(id)}/reactivate`, accountSchema, { method: 'POST', body: '{}' });

export const deleteAccount = async (id: string): Promise<void> =>
  apiClient(accountPath(id), emptyResponseSchema, { method: 'DELETE' });
