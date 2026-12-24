import { apiClient, emptyResponseSchema } from '@/lib';

import { misaAccountExportSchema, misaAccountListSchema, misaAccountSchema } from './schemas';
import { composeMisaAccountQueryString } from './search-params';

import type { IMisaAccount, IMisaAccountExport, IMisaAccountListFilter } from '@finny/shared';

import type { IUpdateMisaAccountVariables } from './types';

const MISA_ACCOUNTS = '/misa-accounts';

/** The whole lookup, 118 rows: the page filters, sorts and pages them (bước 1, 2). */
export const getMisaAccounts = async (signal?: AbortSignal): Promise<IMisaAccount[]> =>
  apiClient(MISA_ACCOUNTS, misaAccountListSchema, { signal });

/** "Lưu" of the dialog (bước 4). */
export const updateMisaAccount = async ({
  id,
  input,
}: IUpdateMisaAccountVariables): Promise<IMisaAccount> =>
  apiClient(`${MISA_ACCOUNTS}/${encodeURIComponent(id)}`, misaAccountSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

/** Bước 5: the rows of the file. The audit line comes with `recordMisaAccountExport`. */
export const exportMisaAccounts = async (
  filter: IMisaAccountListFilter,
): Promise<IMisaAccountExport> =>
  apiClient(
    `${MISA_ACCOUNTS}/export${composeMisaAccountQueryString(filter)}`,
    misaAccountExportSchema,
    { method: 'POST', body: '{}' },
  );

/** The file is written: one line of the audit log, so it is never sent again on its own. */
export const recordMisaAccountExport = async (filter: IMisaAccountListFilter): Promise<void> =>
  apiClient(
    `${MISA_ACCOUNTS}/export/done${composeMisaAccountQueryString(filter)}`,
    emptyResponseSchema,
    { method: 'POST', body: '{}' },
  );
