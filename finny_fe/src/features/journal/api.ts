import { IDEMPOTENCY_KEY_HEADER, JOURNAL_ATTACHMENT_FILE_FIELD } from '@finny/shared';

import { STORED_FILE_UPLOAD_TIMEOUT_MS } from '@/features/stored-file';
import { apiClient, apiFileClient, emptyResponseSchema } from '@/lib';

import {
  accountingLookupsSchema,
  accountingOverviewSchema,
  bookFilterLookupsSchema,
  bookRateSchema,
  employeeLookupsSchema,
  journalEntryCopySchema,
  journalEntryDetailSchema,
  journalEntryPreviewSchema,
  nextDocumentNumberSchema,
  partnerTermsSchema,
  postedJournalEntrySchema,
  postingSuggestionsSchema,
  savedJournalEntrySchema,
  uploadedJournalFileSchema,
} from './schemas';

import type {
  IAccountingLookups,
  IAccountingOverview,
  IBookFilterLookups,
  IBookRate,
  IBookRateQuery,
  IEmployeeLookup,
  IEmployeeLookupQuery,
  IJournalEntryCopy,
  IJournalEntryDetail,
  IJournalEntryPreview,
  INextDocumentNumber,
  INextDocumentNumberQuery,
  IPartnerTerms,
  IPostedJournalEntry,
  IPostingSuggestionQuery,
  IPostingSuggestions,
  IPreviewJournalEntryInput,
  ISavedJournalEntry,
  IUploadedJournalFile,
} from '@finny/shared';

import type {
  ICreateJournalEntryVariables,
  IJournalAttachmentDownload,
  IJournalEntryCopyQuery,
  IJournalEntryRef,
  IUpdateJournalEntryVariables,
} from './types';

const JOURNAL_ENTRIES_PATH = '/journal-entries';
const ACCOUNTING_OVERVIEW_PATH = '/accounting/overview';
const ACCOUNTING_LOOKUPS_PATH = '/accounting/lookups';
const ENTRY_IMPORT_MARKS_PATH = '/entry-imports/marks';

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

/** "Đã kiểm, bỏ dấu" (UC 4.17): the draft may be complete without what its file did not give. */
export const dismissImportMark = async (markId: string): Promise<void> =>
  apiClient(
    `${ENTRY_IMPORT_MARKS_PATH}/${encodeURIComponent(markId)}/dismiss`,
    emptyResponseSchema,
    { method: 'POST' },
  );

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
  input: IPreviewJournalEntryInput,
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

/** The partners go in the body: an entry can name hundreds. Nothing is saved, so this is a read. */
export const getPartnerTerms = async (partnerIds: string[]): Promise<IPartnerTerms[]> =>
  apiClient(`${JOURNAL_ENTRIES_PATH}/partner-terms`, partnerTermsSchema, {
    method: 'POST',
    body: JSON.stringify({ partnerIds }),
  });

export const getBookRate = async ({
  fundSourceId,
  postingDate,
  excludeEntryId,
}: IBookRateQuery): Promise<IBookRate> =>
  apiClient(
    `${JOURNAL_ENTRIES_PATH}/book-rate${toQueryString({ fundSourceId, postingDate, excludeEntryId })}`,
    bookRateSchema,
  );

/**
 * Keeps the file, waiting as long as any other upload of a file. It is attached when the entry is
 * saved, by its `storedFileId`.
 */
export const uploadJournalFile = async (file: File): Promise<IUploadedJournalFile> => {
  const body = new FormData();
  body.set(JOURNAL_ATTACHMENT_FILE_FIELD, file);
  return apiClient(`${JOURNAL_ENTRIES_PATH}/attachments/upload`, uploadedJournalFileSchema, {
    method: 'POST',
    body,
    timeoutMs: STORED_FILE_UPLOAD_TIMEOUT_MS,
  });
};

/** The figures of the "Kế toán" page, of the working company. */
export const getAccountingOverview = async (): Promise<IAccountingOverview> =>
  apiClient(ACCOUNTING_OVERVIEW_PATH, accountingOverviewSchema);

/** The entry as its page shows it, whatever its status; the form of a draft opens on it too. */
export const getJournalEntry = async (id: string): Promise<IJournalEntryDetail> =>
  apiClient(entryPath(id), journalEntryDetailSchema);

/** The bytes of a file of an entry. The backend logs who read it. */
export const downloadJournalAttachment = async ({
  entryId,
  attachmentId,
  isMisaVersion = false,
}: IJournalAttachmentDownload): Promise<Blob> => {
  const holder = `${entryPath(entryId)}${isMisaVersion ? '/misa-version' : ''}`;
  return apiFileClient(`${holder}/attachments/${encodeURIComponent(attachmentId)}/file`);
};

/** What the selects of the form and of the filters offer, of the working company. */
export const getAccountingLookups = async (): Promise<IAccountingLookups> =>
  apiClient(ACCOUNTING_LOOKUPS_PATH, accountingLookupsSchema);

/** What the filters of the books offer, of the working company: the rows out of use too. */
export const getBookFilterLookups = async (): Promise<IBookFilterLookups> =>
  apiClient(`${ACCOUNTING_LOOKUPS_PATH}/book-filters`, bookFilterLookupsSchema);

/**
 * Employees of the working company by part of a code or a name, for a line that names one or for a
 * filter of the books; with `id`, that employee alone.
 */
export const searchLookupEmployees = async ({
  q,
  includesResigned,
  id,
}: IEmployeeLookupQuery): Promise<IEmployeeLookup[]> => {
  const query = toQueryString({ q, includesResigned: includesResigned ? 'true' : undefined, id });
  return apiClient(`${ACCOUNTING_LOOKUPS_PATH}/employees${query}`, employeeLookupsSchema);
};
