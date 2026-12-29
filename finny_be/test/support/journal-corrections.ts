import { randomUUID } from 'node:crypto';
import { IJournalEntry, IJournalEntryLineInput } from '@finny/shared';
import { z } from 'zod';
import { IApi, IReply } from './api';
import { IClerk } from './journal-books';
import {
  journalEntryDetailSchema,
  journalEntrySchema,
  journalIssueSchema,
  postedJournalEntrySchema,
} from './journal-schemas';

/** The answers of the G3 routes, as strict as the other journal answers. */
const dayRangeSchema = z.strictObject({ from: z.iso.date(), to: z.iso.date() });
const checkItemSchema = z.strictObject({
  allowed: z.boolean(),
  blockers: z.array(journalIssueSchema),
});

export const amendCheckSchema = z.strictObject({
  amend: checkItemSchema,
  cancel: checkItemSchema,
  reverse: checkItemSchema,
  amendPostingDateRange: dayRangeSchema.nullable(),
  reversalPostingDateRange: dayRangeSchema.nullable(),
  // For a page opened before v0.4.0.
  reversalDescription: z.literal(''),
});

export const amendedSchema = z.strictObject({
  entry: journalEntryDetailSchema,
  revisionNo: z.number().int().positive(),
  notices: postedJournalEntrySchema.shape.notices,
});

export const reversedSchema = z.strictObject({
  entry: journalEntrySchema,
  // For a page opened before v0.4.0.
  postResult: z.strictObject({
    posted: z.literal(true),
    code: z.null(),
    issues: z.array(z.never()),
  }),
});

/** The routes of the corrections of a posted entry, as `clerk` calls them. */
export const correctionsApi = (api: IApi, clerk: IClerk) => {
  const asClerk = { token: clerk.token, companyId: clerk.companyId };
  return {
    /** `version`: the one the page read, which the button sends. */
    check: (id: string, version?: number): Promise<IReply> =>
      api.get(
        `/journal-entries/${id}/amend-check${version === undefined ? '' : `?version=${version}`}`,
        asClerk,
      ),
    amend: (id: string, body: object): Promise<IReply> =>
      api.post(`/journal-entries/${id}/amend`, { ...asClerk, body }),
    cancel: (id: string, body: object): Promise<IReply> =>
      api.post(`/journal-entries/${id}/cancel`, { ...asClerk, body }),
    reverse: (id: string, body: object, key: string = randomUUID()): Promise<IReply> =>
      api.post(`/journal-entries/${id}/reversal`, {
        ...asClerk,
        body,
        headers: { 'Idempotency-Key': key },
      }),
    revisions: (id: string): Promise<IReply> =>
      api.get(`/journal-entries/${id}/revisions`, asClerk),
    revision: (id: string, no: number): Promise<IReply> =>
      api.get(`/journal-entries/${id}/revisions/${no}`, asClerk),
    history: (id: string): Promise<IReply> => api.get(`/journal-entries/${id}/history`, asClerk),
    attach: (id: string, body: object): Promise<IReply> =>
      api.post(`/journal-entries/${id}/attachments`, { ...asClerk, body }),
    detach: (id: string, attachmentId: string, body: object): Promise<IReply> =>
      api.post(`/journal-entries/${id}/attachments/${attachmentId}/remove`, { ...asClerk, body }),
    describe: (id: string, attachmentId: string, body: object): Promise<IReply> =>
      api.patch(`/journal-entries/${id}/attachments/${attachmentId}`, { ...asClerk, body }),
  };
};

/** The form of an amendment: the posted entry with `lines` keeping the ids of its lines. */
export const amendedOf = (
  entry: IJournalEntry,
  lines: IJournalEntryLineInput[],
  over: object = {},
) => ({
  postingDate: entry.postingDate,
  documentDate: entry.documentDate,
  description: entry.description,
  currencyCode: entry.currencyCode,
  templateId: null,
  inputMode: entry.inputMode,
  lines: lines.map((line, index) => ({ ...line, id: entry.lines[index]?.id })),
  attachments: [],
  cashFlowOverrides: [],
  ...over,
});

/** The box "Ghi đảo" filled in for an entry of January. */
export const reversalOf = (entry: IJournalEntry, basisFileId: string, over: object = {}) => ({
  version: entry.version,
  postingDate: '2027-02-05',
  reversalBasis: 'Biên bản đối chiếu công nợ số 12',
  basisFileIds: [basisFileId],
  ...over,
});
