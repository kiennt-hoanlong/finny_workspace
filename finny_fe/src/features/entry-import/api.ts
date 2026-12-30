import { ENTRY_IMPORT_FILE_FIELD } from '@finny/shared';

import { apiClient, apiFileClient, emptyResponseSchema } from '@/lib';

import {
  cancelledEntryImportSchema,
  entryImportCheckAnswerSchema,
  entryImportCheckRefSchema,
  entryImportDetailSchema,
  entryImportEntryPageSchema,
  entryImportErrorFileSchema,
  entryImportIssuePageSchema,
  entryImportPageSchema,
  madeEntryImportSchema,
  postedEntryImportSchema,
} from './schemas';

import type {
  ICancelEntryImportInput,
  ICancelledEntryImport,
  ICreateEntryImportInput,
  IDeleteEntryImportInput,
  IEntryImport,
  IEntryImportCheckRef,
  IEntryImportDetail,
  IEntryImportErrorFile,
  IEntryImportIssue,
  IEntryImportListEntry,
  IEntryImportPageQuery,
  IMadeEntryImport,
  IPostedEntryImport,
  IPostEntryImportInput,
  TEntryImportCheckAnswer,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type {
  ICancelEntryImportVariables,
  IDeleteEntryImportVariables,
  IPostEntryImportVariables,
} from './types';

const ENTRY_IMPORTS_PATH = '/entry-imports';
const CHECKS_PATH = `${ENTRY_IMPORTS_PATH}/checks`;

/**
 * A file has up to 10,000 rows to read, check and write. A little over what the server of this app
 * waits for the backend on these routes, so that its answer is the one that is told.
 */
const LONG_TIMEOUT_MS = 58_000;

const importPath = (id: string): string => `${ENTRY_IMPORTS_PATH}/${encodeURIComponent(id)}`;

const checkPath = (id: string): string => `${CHECKS_PATH}/${encodeURIComponent(id)}`;

/** A page often comes from the URL: a hand-edited one is kept a whole number from 1. */
const toPageQuery = ({ page }: IEntryImportPageQuery): string => {
  if (page === undefined) return '';
  return `?page=${Number.isInteger(page) && page > 1 ? page : 1}`;
};

/** The imports of the working company, newest first, 50 a page. */
export const getEntryImports = async (
  query: IEntryImportPageQuery,
): Promise<IPaginatedResponse<IEntryImport>> =>
  apiClient(`${ENTRY_IMPORTS_PATH}${toPageQuery(query)}`, entryImportPageSchema);

/** One import, with the documents of its file that were left out or merged. */
export const getEntryImportById = async (id: string): Promise<IEntryImportDetail> =>
  apiClient(importPath(id), entryImportDetailSchema);

/** The entries of an import, in the order of the file, 50 a page. */
export const getEntryImportEntries = async (
  id: string,
  query: IEntryImportPageQuery,
): Promise<IPaginatedResponse<IEntryImportListEntry>> =>
  apiClient(`${importPath(id)}/entries${toPageQuery(query)}`, entryImportEntryPageSchema);

/** What keeps the drafts of an import from being posted, in the order of the file, 50 a page. */
export const getEntryImportIssues = async (
  id: string,
  query: IEntryImportPageQuery,
): Promise<IPaginatedResponse<IEntryImportIssue>> =>
  apiClient(`${importPath(id)}/issues${toPageQuery(query)}`, entryImportIssuePageSchema, {
    timeoutMs: LONG_TIMEOUT_MS,
  });

/** "Tải mẫu tệp": the Excel template, its header row alone. */
export const downloadEntryImportTemplate = async (): Promise<Blob> =>
  apiFileClient(`${ENTRY_IMPORTS_PATH}/template`);

/**
 * The file an import was made from, as uploaded. Each call is a line of the audit log, so it is
 * sent on a click, as the two of "Tải tệp lỗi" are.
 */
export const downloadEntryImportFile = async (id: string): Promise<Blob> =>
  apiFileClient(`${importPath(id)}/file`);

/**
 * "Nhập": keeps the file and answers the id of its check, which makes nothing yet. A file that
 * cannot be read is refused whole: `readEntryImportFileIssue(error)`.
 */
export const checkEntryImportFile = async (file: File): Promise<IEntryImportCheckRef> => {
  const body = new FormData();
  body.set(ENTRY_IMPORT_FILE_FIELD, file);
  return apiClient(CHECKS_PATH, entryImportCheckRefSchema, {
    method: 'POST',
    body,
    timeoutMs: LONG_TIMEOUT_MS,
  });
};

/** What the file makes with the choices sent, against the books as they are. It writes nothing. */
export const reviewEntryImportCheck = async ({
  checkId,
  choices,
}: ICreateEntryImportInput): Promise<TEntryImportCheckAnswer> =>
  apiClient(`${checkPath(checkId)}/review`, entryImportCheckAnswerSchema, {
    method: 'POST',
    body: JSON.stringify(choices),
    timeoutMs: LONG_TIMEOUT_MS,
  });

/** "Tải tệp lỗi" of a check: every row of the documents the file would leave out. */
export const getEntryImportCheckErrorRows = async ({
  checkId,
  choices,
}: ICreateEntryImportInput): Promise<IEntryImportErrorFile> =>
  apiClient(`${checkPath(checkId)}/error-rows`, entryImportErrorFileSchema, {
    method: 'POST',
    body: JSON.stringify(choices),
    timeoutMs: LONG_TIMEOUT_MS,
  });

/** "Tải tệp lỗi" of an import. */
export const getEntryImportErrorRows = async (id: string): Promise<IEntryImportErrorFile> =>
  apiClient(`${importPath(id)}/error-rows`, entryImportErrorFileSchema, {
    timeoutMs: LONG_TIMEOUT_MS,
  });

/**
 * "Lập bút toán Nháp". One check makes one import: sent again by the same user it answers what was
 * made the first time, by another it is refused (`ENTRY_IMPORT_STALE`).
 */
export const createEntryImport = async (
  input: ICreateEntryImportInput,
): Promise<IMadeEntryImport> =>
  apiClient(ENTRY_IMPORTS_PATH, madeEntryImportSchema, {
    method: 'POST',
    body: JSON.stringify(input),
    timeoutMs: LONG_TIMEOUT_MS,
  });

/**
 * "Ghi sổ lần nhập": every draft that can be posted, the others stay drafts. Sent again by whoever
 * posted them, it answers what was posted the first time; an import that is not the one the dialog
 * showed is refused (`ENTRY_IMPORT_STALE`).
 */
export const postEntryImport = async ({
  id,
  ...input
}: IPostEntryImportVariables): Promise<IPostedEntryImport> =>
  apiClient(`${importPath(id)}/post`, postedEntryImportSchema, {
    method: 'POST',
    body: JSON.stringify(input satisfies IPostEntryImportInput),
    timeoutMs: LONG_TIMEOUT_MS,
  });

/** "Xóa lần nhập": an import none of whose entries was ever posted, with its drafts. */
export const deleteEntryImport = async ({
  id,
  ...input
}: IDeleteEntryImportVariables): Promise<void> =>
  apiClient(importPath(id), emptyResponseSchema, {
    method: 'DELETE',
    body: JSON.stringify(input satisfies IDeleteEntryImportInput),
    timeoutMs: LONG_TIMEOUT_MS,
  });

/**
 * "Hủy lần nhập": every entry of the import still in the books is cancelled, or none is
 * (`ENTRY_IMPORT_CANCEL_BLOCKED`), and the drafts left are deleted.
 */
export const cancelEntryImport = async ({
  id,
  ...input
}: ICancelEntryImportVariables): Promise<ICancelledEntryImport> =>
  apiClient(`${importPath(id)}/cancel`, cancelledEntryImportSchema, {
    method: 'POST',
    body: JSON.stringify(input satisfies ICancelEntryImportInput),
    timeoutMs: LONG_TIMEOUT_MS,
  });
