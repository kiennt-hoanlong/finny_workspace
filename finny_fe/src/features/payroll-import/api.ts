import {
  IDEMPOTENCY_KEY_HEADER,
  PAYROLL_IMPORT_ACCOUNTS,
  PAYROLL_IMPORT_FILE_FIELD,
  PAYROLL_IMPORT_MONTH_FIELD,
} from '@finny/shared';

import { apiClient, apiFileClient, emptyResponseSchema, LONG_REQUEST_TIMEOUT_MS } from '@/lib';

import {
  cancelledPayrollImportSchema,
  payrollImportDetailSchema,
  payrollImportEntryPageSchema,
  payrollImportErrorRowsSchema,
  payrollImportPageSchema,
  payrollImportSchema,
  postedPayrollImportSchema,
} from './schemas';

import type {
  ICancelledPayrollImport,
  ICancelPayrollImportInput,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportEntryListQuery,
  IPayrollImportErrorRows,
  IPayrollImportListQuery,
  IPayrollImportVersionInput,
  IPostedPayrollImport,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type {
  ICancelPayrollImportVariables,
  ICreatePayrollImportVariables,
  IDismissPayrollMarkVariables,
  IPayrollImportRef,
} from './types';

const PAYROLL_IMPORTS_PATH = '/payroll-imports';

const importPath = (id: string): string => `${PAYROLL_IMPORTS_PATH}/${encodeURIComponent(id)}`;

/**
 * Left out, no page is sent and the backend answers the first one. A page often comes from the
 * URL: a hand-edited one is kept a whole number from 1.
 */
const toPageQuery = (page: number | undefined): string => {
  if (page === undefined) return '';
  return `?page=${Number.isInteger(page) && page > 1 ? page : 1}`;
};

/** The imports of the working company, newest first, 50 a page. */
export const getPayrollImports = async ({
  page,
}: IPayrollImportListQuery): Promise<IPaginatedResponse<IPayrollImport>> =>
  apiClient(`${PAYROLL_IMPORTS_PATH}${toPageQuery(page)}`, payrollImportPageSchema);

/** One import, with the totals of its file, the employees it left out and the rows to complete. */
export const getPayrollImportById = async (id: string): Promise<IPayrollImportDetail> =>
  apiClient(importPath(id), payrollImportDetailSchema);

/** The entries of an import, one an employee, in the order of the employee codes, 50 a page. */
export const getPayrollImportEntries = async (
  id: string,
  { page }: IPayrollImportEntryListQuery,
): Promise<IPaginatedResponse<IPayrollImportEntry>> =>
  apiClient(`${importPath(id)}/entries${toPageQuery(page)}`, payrollImportEntryPageSchema);

/** "Tải mẫu tệp": the Excel template of Bảng 4.16a. */
export const downloadPayrollImportTemplate = async (): Promise<Blob> =>
  apiFileClient(`${PAYROLL_IMPORTS_PATH}/template`);

/**
 * The file an import was made from, as uploaded. Each call is a line of the audit log, so it is
 * sent on a click.
 */
export const downloadPayrollImportFile = async (id: string): Promise<Blob> =>
  apiFileClient(`${importPath(id)}/file`);

/**
 * The rows of the file that were left out, for "Tải tệp lỗi". A line of the audit log each time
 * too: a POST, so that nothing on the way answers it from memory.
 */
export const getPayrollImportErrorRows = async (id: string): Promise<IPayrollImportErrorRows> =>
  apiClient(`${importPath(id)}/error-rows`, payrollImportErrorRowsSchema, {
    method: 'POST',
    timeoutMs: LONG_REQUEST_TIMEOUT_MS,
  });

/**
 * Takes in the payroll file of a month: a draft entry for each employee whose row can be read, the
 * others left out with the reason. A file that is not the template is refused, and nothing is
 * saved: `readPayrollFileIssue(error)`.
 */
export const createPayrollImport = async ({
  idempotencyKey,
  salaryMonth,
  file,
  accounts,
}: ICreatePayrollImportVariables): Promise<IPayrollImport> => {
  const body = new FormData();
  body.set(PAYROLL_IMPORT_MONTH_FIELD, salaryMonth);
  PAYROLL_IMPORT_ACCOUNTS.forEach((field) => {
    body.set(field, accounts[field]);
  });
  body.set(PAYROLL_IMPORT_FILE_FIELD, file);
  return apiClient(PAYROLL_IMPORTS_PATH, payrollImportSchema, {
    method: 'POST',
    headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
    body,
    timeoutMs: LONG_REQUEST_TIMEOUT_MS,
  });
};

/**
 * Posts each draft of the import that can be: `issues` says what keeps the others. When none can
 * be, it is refused: `readPayrollImportEntryIssues(error)`.
 */
export const postPayrollImport = async ({
  id,
  version,
}: IPayrollImportRef): Promise<IPostedPayrollImport> =>
  apiClient(`${importPath(id)}/post`, postedPayrollImportSchema, {
    method: 'POST',
    body: JSON.stringify({ version } satisfies IPayrollImportVersionInput),
    timeoutMs: LONG_REQUEST_TIMEOUT_MS,
  });

/** "Đã kiểm, bỏ dấu": the draft of a row may go without its department. */
export const dismissPayrollImportMark = async ({
  importId,
  entryId,
}: IDismissPayrollMarkVariables): Promise<IPayrollImport> =>
  apiClient(
    `${importPath(importId)}/entries/${encodeURIComponent(entryId)}/dismiss-mark`,
    payrollImportSchema,
    { method: 'POST' },
  );

/** QT-82 h: only an import not posted yet is deleted, with its drafts. */
export const deletePayrollImport = async ({ id, version }: IPayrollImportRef): Promise<void> =>
  apiClient(importPath(id), emptyResponseSchema, {
    method: 'DELETE',
    body: JSON.stringify({ version } satisfies IPayrollImportVersionInput),
    timeoutMs: LONG_REQUEST_TIMEOUT_MS,
  });

/**
 * QT-82 g: cancels every entry of a posted import that is still posted, or none. The drafts left
 * with it are deleted.
 */
export const cancelPayrollImport = async ({
  id,
  version,
  reason,
}: ICancelPayrollImportVariables): Promise<ICancelledPayrollImport> =>
  apiClient(`${importPath(id)}/cancel`, cancelledPayrollImportSchema, {
    method: 'POST',
    body: JSON.stringify({ version, reason } satisfies ICancelPayrollImportInput),
    timeoutMs: LONG_REQUEST_TIMEOUT_MS,
  });
