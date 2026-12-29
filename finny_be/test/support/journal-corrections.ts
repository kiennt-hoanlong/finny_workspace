import { randomUUID } from 'node:crypto';
import {
  EJournalAttachmentPurpose,
  IJournalAttachmentInput,
  IJournalEntry,
  IJournalEntryLine,
  IJournalEntryLineInput,
} from '@finny/shared';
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

/** A line in dong as the form of an amendment gives it back, untouched. */
export const sentLineOf = (line: IJournalEntryLine): IJournalEntryLineInput => ({
  id: line.id,
  pairNo: line.pairNo,
  accountId: line.account.id,
  debit: line.debit,
  credit: line.credit,
  partnerId: line.partner?.id ?? null,
  employeeId: line.employee?.id ?? null,
  departmentId: line.department?.id ?? null,
  expenseItemId: line.expenseItem?.id ?? null,
  projectId: line.project?.id ?? null,
  projectItemId: line.projectItem?.id ?? null,
  fundSourceId: line.fundSource?.id ?? null,
  dueDate: line.dueDate,
  foreignAmount: null,
  rateType: null,
  description: line.description,
});

/** A file as every form sends it. */
export const evidenceOf = (storedFileId: string): IJournalAttachmentInput => ({
  storedFileId,
  purpose: EJournalAttachmentPurpose.Evidence,
  fileCategory: null,
  note: null,
});

/** What the form sends when nothing was typed: the debit of a pair first, every file as evidence. */
export const sentBack = (entry: IJournalEntry, over: object = {}) => ({
  ...amendedOf(entry, []),
  lines: entry.lines
    .map(sentLineOf)
    .sort((a, b) => (a.pairNo ?? 0) - (b.pairNo ?? 0) || (a.pairNo ? b.debit - a.debit : 0)),
  attachments: entry.attachments.map(({ storedFileId }) => evidenceOf(storedFileId)),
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
