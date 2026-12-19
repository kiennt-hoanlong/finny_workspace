import { apiClient, emptyResponseSchema } from '@/lib';

import { FISCAL_YEAR_FILE_UPLOAD_TIMEOUT_MS } from './config';
import { readFileAsBase64 } from './file-base64';
import {
  accountingPeriodListSchema,
  fiscalYearDefaultsSchema,
  fiscalYearFileSchema,
  fiscalYearListSchema,
  fiscalYearSchema,
} from './schemas';

import type {
  IAccountingPeriodView,
  ICreateFiscalYearInput,
  IFiscalYearDefaults,
  IFiscalYearFile,
  IFiscalYearListFilter,
  IFiscalYearView,
  IUploadFiscalYearFileInput,
} from '@finny/shared';

import type { IDeleteFiscalYearVariables, IUpdateFiscalYearVariables } from './types';

const FISCAL_YEARS = '/fiscal-years';

const fiscalYearPath = (id: string): string => `${FISCAL_YEARS}/${encodeURIComponent(id)}`;

/** The years of the working company, newest first (UC 4.3 bước 1). */
export const getFiscalYears = async (
  filter: IFiscalYearListFilter,
  signal?: AbortSignal,
): Promise<IFiscalYearView[]> => {
  const search = filter.status ? `?status=${encodeURIComponent(filter.status)}` : '';
  return apiClient(`${FISCAL_YEARS}${search}`, fiscalYearListSchema, { signal });
};

/** What "Mở năm tài chính" opens with (bước 3, 3a). */
export const getFiscalYearDefaults = async (signal?: AbortSignal): Promise<IFiscalYearDefaults> =>
  apiClient(`${FISCAL_YEARS}/defaults`, fiscalYearDefaultsSchema, { signal });

export const getFiscalYear = async (id: string, signal?: AbortSignal): Promise<IFiscalYearView> =>
  apiClient(fiscalYearPath(id), fiscalYearSchema, { signal });

export const getFiscalYearPeriods = async (
  id: string,
  signal?: AbortSignal,
): Promise<IAccountingPeriodView[]> =>
  apiClient(`${fiscalYearPath(id)}/periods`, accountingPeriodListSchema, { signal });

/**
 * Puts a file in the store before the year that holds it is saved. As base64 in a JSON body: this
 * app's server passes on JSON writes only (CSRF guard).
 */
export const uploadFiscalYearFile = async (file: File): Promise<IFiscalYearFile> => {
  const input: IUploadFiscalYearFileInput = {
    fileName: file.name,
    contentBase64: await readFileAsBase64(file),
  };
  return apiClient(`${FISCAL_YEARS}/files`, fiscalYearFileSchema, {
    method: 'POST',
    body: JSON.stringify(input),
    timeoutMs: FISCAL_YEAR_FILE_UPLOAD_TIMEOUT_MS,
  });
};

export const createFiscalYear = async (input: ICreateFiscalYearInput): Promise<IFiscalYearView> =>
  apiClient(FISCAL_YEARS, fiscalYearSchema, { method: 'POST', body: JSON.stringify(input) });

export const updateFiscalYear = async ({
  id,
  input,
}: IUpdateFiscalYearVariables): Promise<IFiscalYearView> =>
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
