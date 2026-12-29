import { IDEMPOTENCY_KEY_HEADER } from '@finny/shared';

import { journalAttachmentSchema, journalEntryDetailSchema } from '@/features/journal';
import { apiClient } from '@/lib';

import {
  amendedJournalEntrySchema,
  journalAmendCheckSchema,
  journalEntryAttachmentsSchema,
  journalRevisionDetailSchema,
  journalRevisionsSchema,
  reversedJournalEntrySchema,
} from './schemas';

import type {
  IAmendedJournalEntry,
  IJournalAmendCheck,
  IJournalAttachment,
  IJournalEntryAttachments,
  IJournalEntryDetail,
  IJournalRevision,
  IJournalRevisionDetail,
  IReversedJournalEntry,
} from '@finny/shared';

import type { IJournalAttachmentRef } from '@/features/journal';

import type {
  IAmendJournalEntryVariables,
  IAttachJournalFilesVariables,
  ICancelJournalEntryVariables,
  IDetachJournalFileVariables,
  IJournalRevisionRef,
  IReverseJournalEntryRequest,
  IUpdateJournalAttachmentVariables,
} from './types';

const entryPath = (id: string): string => `/journal-entries/${encodeURIComponent(id)}`;

const attachmentPath = ({ entryId, attachmentId }: IJournalAttachmentRef): string =>
  `${entryPath(entryId)}/attachments/${encodeURIComponent(attachmentId)}`;

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

/**
 * Route 3.1: asked each time a button is pressed, since a period may have been locked meanwhile.
 * With the `version` of the entry on screen, one changed since is refused as such (UC 4.5 4b).
 */
export const getJournalAmendCheck = async (
  id: string,
  version?: number,
  signal?: AbortSignal,
): Promise<IJournalAmendCheck> => {
  const query = version === undefined ? '' : `?version=${version}`;
  return apiClient(`${entryPath(id)}/amend-check${query}`, journalAmendCheckSchema, { signal });
};

/** Route 3.2, "Sửa" of a posted entry: it keeps its numbers and stays posted (QT-19). */
export const amendJournalEntry = async ({
  id,
  input,
}: IAmendJournalEntryVariables): Promise<IAmendedJournalEntry> =>
  apiClient(`${entryPath(id)}/amend`, amendedJournalEntrySchema, post(input));

/** Route 3.3, "Hủy bút toán" (QT-28): answers with the entry, now cancelled. */
export const cancelJournalEntry = async ({
  id,
  input,
}: ICancelJournalEntryVariables): Promise<IJournalEntryDetail> =>
  apiClient(`${entryPath(id)}/cancel`, journalEntryDetailSchema, post(input));

/** Route 3.4, "Ghi đảo" (QT-21): the reversal made and posted at once, or nothing at all. */
export const reverseJournalEntry = async ({
  id,
  idempotencyKey,
  input,
}: IReverseJournalEntryRequest): Promise<IReversedJournalEntry> =>
  apiClient(`${entryPath(id)}/reversal`, reversedJournalEntrySchema, {
    ...post(input),
    headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
  });

/** Route 3.5, "Lịch sử sửa" (QT-29): newest first. */
export const getJournalRevisions = async (
  id: string,
  signal?: AbortSignal,
): Promise<IJournalRevision[]> =>
  apiClient(`${entryPath(id)}/revisions`, journalRevisionsSchema, { signal });

/** Route 3.6, "Xem bản chụp": the entry before and after one revision. */
export const getJournalRevision = async (
  { entryId, revisionNo }: IJournalRevisionRef,
  signal?: AbortSignal,
): Promise<IJournalRevisionDetail> =>
  apiClient(`${entryPath(entryId)}/revisions/${revisionNo}`, journalRevisionDetailSchema, {
    signal,
  });

/** Route 3.7: attaches files kept beforehand with `uploadJournalFile`. */
export const attachJournalFiles = async ({
  id,
  input,
}: IAttachJournalFilesVariables): Promise<IJournalEntryAttachments> =>
  apiClient(`${entryPath(id)}/attachments`, journalEntryAttachmentsSchema, post(input));

/** Route 3.8: a posted entry keeps the file, marked as detached; a draft loses it. */
export const detachJournalFile = async ({
  input,
  ...ref
}: IDetachJournalFileVariables): Promise<IJournalEntryAttachments> =>
  apiClient(`${attachmentPath(ref)}/remove`, journalEntryAttachmentsSchema, post(input));

/** Route 3.10: "Loại hồ sơ" and "Ghi chú" of one file. */
export const updateJournalAttachment = async ({
  input,
  ...ref
}: IUpdateJournalAttachmentVariables): Promise<IJournalAttachment> =>
  apiClient(attachmentPath(ref), journalAttachmentSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
