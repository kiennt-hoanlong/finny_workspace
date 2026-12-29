import { uploadFile } from '@/features/stored-file';
import { apiClient, emptyResponseSchema } from '@/lib';

import {
  cashSourceCheckSchema,
  cashSourceListSchema,
  cashSourceOptionsSchema,
  cashSourceSavedSchema,
  cashSourceSchema,
  revealedAccountNumberSchema,
} from './schemas';

import type {
  ICashSource,
  ICashSourceCheck,
  ICashSourceOptions,
  ICashSourceQuery,
  ICashSourceSaved,
  ICreateCashSourceInput,
  ISendCashSourceInput,
  IUploadedStoredFile,
} from '@finny/shared';

import type {
  ICashSourceSendVariables,
  IChangeCustodianVariables,
  IDeleteCashSourceVariables,
  IUpdateCashSourceVariables,
} from './types';

const CASH_SOURCES = '/cash-sources';

const sourcePath = (id: string): string => `${CASH_SOURCES}/${encodeURIComponent(id)}`;

const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) });

/** Bảng 4.16 row 15: the bank's confirmation, kept until the source is saved. */
export const uploadCashSourceFile = async (file: File): Promise<IUploadedStoredFile> =>
  uploadFile(`${CASH_SOURCES}/attachments/upload`, file);

/** The sources of the working company by code; inactive ones only when asked (bước 1). */
export const getCashSources = async (
  query: ICashSourceQuery,
  signal?: AbortSignal,
): Promise<ICashSource[]> => {
  const search = new URLSearchParams();
  if (query.kind) search.set('kind', query.kind);
  if (query.status) search.set('status', query.status);
  if (query.isMissingFile) search.set('isMissingFile', 'true');
  const suffix = search.size > 0 ? `?${search.toString()}` : '';
  return apiClient(`${CASH_SOURCES}${suffix}`, cashSourceListSchema, { signal });
};

/** One source of the working company, whatever its status. */
export const getCashSource = async (id: string, signal?: AbortSignal): Promise<ICashSource> =>
  apiClient(sourcePath(id), cashSourceSchema, { signal });

/** The accounts, "Gợi ý" first, and the eligible custodians of the add form (bước 2). */
export const getCashSourceOptions = async (signal?: AbortSignal): Promise<ICashSourceOptions> =>
  apiClient(`${CASH_SOURCES}/options`, cashSourceOptionsSchema, { signal });

/** "Hiện" (QT-59 k): the whole account number, for a viewer who sees it masked. */
export const getCashSourceAccountNumber = async (id: string): Promise<string | null> =>
  (await apiClient(`${sourcePath(id)}/account-number`, revealedAccountNumberSchema)).accountNumber;

/** "Lưu" of the add form: 3a to 3k, nothing saved; the warnings of 3f and 3k. */
export const checkCashSource = async (input: ICreateCashSourceInput): Promise<ICashSourceCheck> =>
  apiClient(`${CASH_SOURCES}/check`, cashSourceCheckSchema, post(input));

/** "Gửi" of the send dialog: the source waits for the CEO (bước 3). */
export const createCashSource = async (input: ISendCashSourceInput): Promise<ICashSourceSaved> =>
  apiClient(CASH_SOURCES, cashSourceSavedSchema, post(input));

export const updateCashSource = async ({
  id,
  input,
}: IUpdateCashSourceVariables): Promise<ICashSourceSaved> =>
  apiClient(sourcePath(id), cashSourceSavedSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

export const changeCashSourceCustodian = async ({
  id,
  input,
}: IChangeCustodianVariables): Promise<ICashSourceSaved> =>
  apiClient(`${sourcePath(id)}/custodian`, cashSourceSavedSchema, post(input));

/** "Ngừng dùng" pressed: refused with what keeps the source in use (3a); nothing is saved. */
export const checkCashSourceDeactivation = async (id: string): Promise<void> =>
  apiClient(`${sourcePath(id)}/deactivate/check`, emptyResponseSchema, { method: 'POST' });

export const deactivateCashSource = async ({
  id,
  input,
}: ICashSourceSendVariables): Promise<ICashSourceSaved> =>
  apiClient(`${sourcePath(id)}/deactivate`, cashSourceSavedSchema, post(input));

export const reactivateCashSource = async ({
  id,
  input,
}: ICashSourceSendVariables): Promise<ICashSourceSaved> =>
  apiClient(`${sourcePath(id)}/reactivate`, cashSourceSavedSchema, post(input));

export const deleteCashSource = async ({
  id,
  expectedUpdatedAt,
}: IDeleteCashSourceVariables): Promise<void> => {
  const search = new URLSearchParams({ expectedUpdatedAt });
  return apiClient(`${sourcePath(id)}?${search.toString()}`, emptyResponseSchema, {
    method: 'DELETE',
  });
};
