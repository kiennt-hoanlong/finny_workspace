import { IDEMPOTENCY_KEY_HEADER, JOURNAL_ATTACHMENT_FILE_FIELD } from '@finny/shared';

import { apiClient, emptyResponseSchema } from '@/lib';

import {
  accountingOverviewSchema,
  bookRateSchema,
  journalEntryCopySchema,
  journalEntryPreviewSchema,
  nextDocumentNumberSchema,
  postedJournalEntrySchema,
  postingSuggestionsSchema,
  savedJournalEntrySchema,
  uploadedJournalFileSchema,
} from './schemas';

import type {
  IAccountingOverview,
  IBookRate,
  IBookRateQuery,
  IJournalEntryCopy,
  IJournalEntryInput,
  IJournalEntryPreview,
  INextDocumentNumber,
  INextDocumentNumberQuery,
  IPostedJournalEntry,
  IPostingSuggestionQuery,
  IPostingSuggestions,
  ISavedJournalEntry,
  IUploadedJournalFile,
} from '@finny/shared';

import type {
  ICreateJournalEntryVariables,
  IJournalEntryCopyQuery,
  IJournalEntryRef,
  IUpdateJournalEntryVariables,
} from './types';

const JOURNAL_ENTRIES_PATH = '/journal-entries';
const ACCOUNTING_OVERVIEW_PATH = '/accounting/overview';

const entryPath = (id: string): string => `${JOURNAL_ENTRIES_PATH}/${encodeURIComponent(id)}`;

/** A value left out, or empty, is not sent. */
const toQueryString = (query: Record<string, string | undefined>): string => {
  const given = Object.entries(query).filter((entry): entry is [string, string] =>
    Boolean(entry[1]),
  );
  return `?${new URLSearchParams(given).toString()}`;
};

/**
 * Saves a draft, and posts it when `input.post` is set. A draft that could be saved but not posted
 * is a success: `postResult` says why.
 */
export const createJournalEntry = async ({
  idempotencyKey,
  input,
}: ICreateJournalEntryVariables): Promise<ISavedJournalEntry> =>
  apiClient(JOURNAL_ENTRIES_PATH, savedJournalEntrySchema, {
    method: 'POST',
    headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
    body: JSON.stringify(input),
  });

/** The whole draft is sent: a line left out is deleted. */
export const updateJournalEntry = async ({
  id,
  input,
}: IUpdateJournalEntryVariables): Promise<ISavedJournalEntry> =>
  apiClient(entryPath(id), savedJournalEntrySchema, { method: 'PUT', body: JSON.stringify(input) });

/** QT-20: only a draft can be deleted. */
export const deleteJournalEntry = async ({ id, version }: IJournalEntryRef): Promise<void> =>
  apiClient(entryPath(id), emptyResponseSchema, {
    method: 'DELETE',
    body: JSON.stringify({ version }),
  });

export const postJournalEntry = async ({
  id,
  version,
}: IJournalEntryRef): Promise<IPostedJournalEntry> =>
  apiClient(`${entryPath(id)}/post`, postedJournalEntrySchema, {
    method: 'POST',
    body: JSON.stringify({ version }),
  });

/** What saving the entry would find. Nothing is saved, so this is a read. */
export const previewJournalEntry = async (
  input: IJournalEntryInput,
): Promise<IJournalEntryPreview> =>
  apiClient(`${JOURNAL_ENTRIES_PATH}/validate`, journalEntryPreviewSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const getJournalEntryCopy = async ({
  id,
  copyKind,
}: IJournalEntryCopyQuery): Promise<IJournalEntryCopy> =>
  apiClient(`${entryPath(id)}/copy-template${toQueryString({ copyKind })}`, journalEntryCopySchema);

export const getNextDocumentNumber = async ({
  documentTypeId,
  documentDate,
}: INextDocumentNumberQuery): Promise<INextDocumentNumber> =>
  apiClient(
    `${JOURNAL_ENTRIES_PATH}/next-document-number${toQueryString({ documentTypeId, documentDate })}`,
    nextDocumentNumberSchema,
  );

export const getPostingSuggestions = async ({
  description,
  partnerId,
  expenseItemId,
}: IPostingSuggestionQuery): Promise<IPostingSuggestions> =>
  apiClient(
    `${JOURNAL_ENTRIES_PATH}/posting-suggestions${toQueryString({ description, partnerId, expenseItemId })}`,
    postingSuggestionsSchema,
  );

export const getBookRate = async ({
  fundSourceId,
  postingDate,
  excludeEntryId,
}: IBookRateQuery): Promise<IBookRate> =>
  apiClient(
    `${JOURNAL_ENTRIES_PATH}/book-rate${toQueryString({ fundSourceId, postingDate, excludeEntryId })}`,
    bookRateSchema,
  );

/** Keeps the file. It is attached when the entry is saved, by its `storedFileId`. */
export const uploadJournalFile = async (file: File): Promise<IUploadedJournalFile> => {
  const body = new FormData();
  body.set(JOURNAL_ATTACHMENT_FILE_FIELD, file);
  return apiClient(`${JOURNAL_ENTRIES_PATH}/attachments/upload`, uploadedJournalFileSchema, {
    method: 'POST',
    body,
  });
};

/** The figures of the "Kế toán" page, of the working company. */
export const getAccountingOverview = async (): Promise<IAccountingOverview> =>
  apiClient(ACCOUNTING_OVERVIEW_PATH, accountingOverviewSchema);
