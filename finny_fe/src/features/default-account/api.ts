import { apiClient } from '@/lib';

import { defaultAccountListSchema, defaultAccountSchema } from './schemas';

import type {
  IDefaultAccount,
  IDefaultAccountInput,
  IDefaultAccountListQuery,
} from '@finny/shared';

import type { IDefaultAccountActionVariables, IUpdateDefaultAccountVariables } from './types';

const DEFAULT_ACCOUNTS = '/default-accounts';

const rowPath = (id: string): string => `${DEFAULT_ACCOUNTS}/${encodeURIComponent(id)}`;

const send = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });

/** The shared rows and the working company's own, sorted by the backend (4.12 bước 1). */
export const getDefaultAccounts = async (
  query: IDefaultAccountListQuery,
  signal?: AbortSignal,
): Promise<IDefaultAccount[]> => {
  const search = new URLSearchParams();
  if (query.scope) search.set('scope', query.scope);
  if (query.voucherTypeId) search.set('voucherTypeId', query.voucherTypeId);
  if (query.lineRole) search.set('lineRole', query.lineRole);
  if (query.status) search.set('status', query.status);
  const suffix = search.size > 0 ? `?${search.toString()}` : '';
  return apiClient(`${DEFAULT_ACCOUNTS}${suffix}`, defaultAccountListSchema, { signal });
};

export const createDefaultAccount = async (input: IDefaultAccountInput): Promise<IDefaultAccount> =>
  apiClient(DEFAULT_ACCOUNTS, defaultAccountSchema, send('POST', input));

export const updateDefaultAccount = async ({
  id,
  input,
}: IUpdateDefaultAccountVariables): Promise<IDefaultAccount> =>
  apiClient(rowPath(id), defaultAccountSchema, send('PATCH', input));

export const deactivateDefaultAccount = async ({
  id,
  expectedUpdatedAt,
}: IDefaultAccountActionVariables): Promise<IDefaultAccount> =>
  apiClient(`${rowPath(id)}/deactivate`, defaultAccountSchema, send('POST', { expectedUpdatedAt }));

export const reactivateDefaultAccount = async ({
  id,
  expectedUpdatedAt,
}: IDefaultAccountActionVariables): Promise<IDefaultAccount> =>
  apiClient(`${rowPath(id)}/reactivate`, defaultAccountSchema, send('POST', { expectedUpdatedAt }));
