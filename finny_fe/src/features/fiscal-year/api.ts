import { uploadFile } from '@/features/stored-file';
import { apiClient, composeConfirmPasswordHeaders, emptyResponseSchema } from '@/lib';

import {
  accountingPeriodListSchema,
  accountingPeriodSchema,
  fiscalYearDefaultsSchema,
  fiscalYearListSchema,
  fiscalYearSchema,
  periodLedgerCheckSchema,
  periodLockHistorySchema,
  periodLockPreviewSchema,
  periodReopenResultSchema,
} from './schemas';

import type {
  IAccountingPeriodListFilter,
  IAccountingPeriodListItem,
  ICreateFiscalYearInput,
  IFiscalYearDefaults,
  IFiscalYearDetail,
  IFiscalYearListFilter,
  IPeriodLedgerCheckResult,
  IPeriodLockEventView,
  IPeriodLockPreview,
  IPeriodReopenResult,
  IUploadedStoredFile,
} from '@finny/shared';

import type {
  IDeleteFiscalYearVariables,
  ILockPeriodVariables,
  IReopenPeriodVariables,
  IUpdateFiscalYearVariables,
} from './types';

const FISCAL_YEARS = '/fiscal-years';

const fiscalYearPath = (id: string): string => `${FISCAL_YEARS}/${encodeURIComponent(id)}`;

const periodPath = (id: string): string => `/accounting-periods/${encodeURIComponent(id)}`;

/** Bảng 4.3 rows 9 and 12: the tax notice or the statements, kept until the year is saved. */
export const uploadFiscalYearFile = async (file: File): Promise<IUploadedStoredFile> =>
  uploadFile(`${FISCAL_YEARS}/attachments/upload`, file);

/** The years of the working company, newest first (UC 4.3 bước 1). */
export const getFiscalYears = async (
  filter: IFiscalYearListFilter,
  signal?: AbortSignal,
): Promise<IFiscalYearDetail[]> => {
  const search = filter.status ? `?status=${encodeURIComponent(filter.status)}` : '';
  return apiClient(`${FISCAL_YEARS}${search}`, fiscalYearListSchema, { signal });
};

/** What "Mở năm tài chính" opens with (bước 3, 3a). */
export const getFiscalYearDefaults = async (signal?: AbortSignal): Promise<IFiscalYearDefaults> =>
  apiClient(`${FISCAL_YEARS}/defaults`, fiscalYearDefaultsSchema, { signal });

export const getFiscalYear = async (id: string, signal?: AbortSignal): Promise<IFiscalYearDetail> =>
  apiClient(fiscalYearPath(id), fiscalYearSchema, { signal });

/** The periods of a year under the status filter, period 1 first (UC 4.4 bước 1). */
export const getFiscalYearPeriods = async (
  id: string,
  filter: IAccountingPeriodListFilter,
  signal?: AbortSignal,
): Promise<IAccountingPeriodListItem[]> => {
  const search = filter.status ? `?status=${encodeURIComponent(filter.status)}` : '';
  return apiClient(`${fiscalYearPath(id)}/periods${search}`, accountingPeriodListSchema, {
    signal,
  });
};

/** What "Khóa kỳ" opens with: the six conditions, 4a and 4b (bước 3, 4). */
export const getPeriodLockPreview = async (
  id: string,
  signal?: AbortSignal,
): Promise<IPeriodLockPreview> =>
  apiClient(`${periodPath(id)}/lock-preview`, periodLockPreviewSchema, { signal });

export const lockPeriod = async ({
  id,
  input,
}: ILockPeriodVariables): Promise<IAccountingPeriodListItem> =>
  apiClient(`${periodPath(id)}/lock`, accountingPeriodSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** Opens the period at once, or sends the request to the CEO (Mở lại 4a): the backend decides. */
export const reopenPeriod = async (
  { id, input }: IReopenPeriodVariables,
  password?: string,
): Promise<IPeriodReopenResult> =>
  apiClient(`${periodPath(id)}/reopen`, periodReopenResultSchema, {
    method: 'POST',
    body: JSON.stringify(input),
    // A reopening done at once asks the password again (FIN-02 mục 2.3 dòng 13); a request does not.
    ...(password === undefined ? {} : { headers: composeConfirmPasswordHeaders(password) }),
  });

/** "Lịch sử", the newest first. */
export const getPeriodHistory = async (
  id: string,
  signal?: AbortSignal,
): Promise<IPeriodLockEventView[]> =>
  apiClient(`${periodPath(id)}/history`, periodLockHistorySchema, { signal });

/** "Kiểm tra sổ": the hash computed again and compared with the one kept at the lock. */
export const checkPeriodLedger = async (id: string): Promise<IPeriodLedgerCheckResult> =>
  apiClient(`${periodPath(id)}/ledger-check`, periodLedgerCheckSchema, { method: 'POST' });

export const createFiscalYear = async (input: ICreateFiscalYearInput): Promise<IFiscalYearDetail> =>
  apiClient(FISCAL_YEARS, fiscalYearSchema, { method: 'POST', body: JSON.stringify(input) });

export const updateFiscalYear = async ({
  id,
  input,
}: IUpdateFiscalYearVariables): Promise<IFiscalYearDetail> =>
  apiClient(fiscalYearPath(id), fiscalYearSchema, { method: 'PATCH', body: JSON.stringify(input) });

export const deleteFiscalYear = async ({
  id,
  expectedUpdatedAt,
}: IDeleteFiscalYearVariables): Promise<void> =>
  apiClient(
    `${fiscalYearPath(id)}?expectedUpdatedAt=${encodeURIComponent(expectedUpdatedAt)}`,
    emptyResponseSchema,
    { method: 'DELETE' },
  );
