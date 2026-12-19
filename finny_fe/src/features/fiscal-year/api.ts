import { uploadFile } from '@/features/stored-file';
import { apiClient, emptyResponseSchema } from '@/lib';

import {
  accountingPeriodListSchema,
  fiscalYearDefaultsSchema,
  fiscalYearListSchema,
  fiscalYearSchema,
} from './schemas';

import type {
  IAccountingPeriodView,
  ICreateFiscalYearInput,
  IFiscalYearDefaults,
  IFiscalYearListFilter,
  IFiscalYearView,
  IUploadedStoredFile,
} from '@finny/shared';

import type { IDeleteFiscalYearVariables, IUpdateFiscalYearVariables } from './types';

const FISCAL_YEARS = '/fiscal-years';

const fiscalYearPath = (id: string): string => `${FISCAL_YEARS}/${encodeURIComponent(id)}`;

/** Bảng 4.3 rows 9 and 12: the tax notice or the statements, kept until the year is saved. */
export const uploadFiscalYearFile = async (file: File): Promise<IUploadedStoredFile> =>
  uploadFile(`${FISCAL_YEARS}/attachments/upload`, file);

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
