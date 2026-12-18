import { EJournalRevisionKind } from '@finny/shared';
import { z } from 'zod';

import {
  journalAttachmentSchema,
  journalEntryDetailSchema,
  journalEntrySchema,
  journalIssueSchema,
  journalNoticeSchema,
  journalPostResultSchema,
  missingAttachmentReasonsSchema,
} from '@/features/journal';
import { userRefSchema } from '@/lib';

import type {
  IAmendCheckItem,
  IAmendedJournalEntry,
  IJournalAmendCheck,
  IJournalEntryAttachments,
  IJournalRevision,
  IJournalRevisionDetail,
  ILedgerDayRange,
  IReversedJournalEntry,
  TJournalRevisionSnapshot,
} from '@finny/shared';

const calendarDaySchema = z.iso.date();
const momentSchema = z.iso.datetime();

const dayRangeSchema = z.object({
  from: calendarDaySchema,
  to: calendarDaySchema,
}) satisfies z.ZodType<ILedgerDayRange>;

const amendCheckItemSchema = z.object({
  allowed: z.boolean(),
  blockers: z.array(journalIssueSchema),
}) satisfies z.ZodType<IAmendCheckItem>;

/** Route 3.1: whether the entry may be amended, cancelled, reversed now, and why not. */
export const journalAmendCheckSchema = z.object({
  amend: amendCheckItemSchema,
  cancel: amendCheckItemSchema,
  reverse: amendCheckItemSchema,
  amendPostingDateRange: dayRangeSchema.nullable(),
  reversalPostingDateRange: dayRangeSchema.nullable(),
  reversalDescription: z.string(),
}) satisfies z.ZodType<IJournalAmendCheck>;

/** Route 3.2: the entry as amended, as its page reads it. */
export const amendedJournalEntrySchema = z.object({
  entry: journalEntryDetailSchema,
  revisionNo: z.number(),
  notices: z.array(journalNoticeSchema),
}) satisfies z.ZodType<IAmendedJournalEntry>;

/** Route 3.4: the reversal, posted or left a draft. */
export const reversedJournalEntrySchema = z.object({
  entry: journalEntrySchema,
  postResult: journalPostResultSchema,
}) satisfies z.ZodType<IReversedJournalEntry>;

const journalRevisionSchema = z.object({
  revisionNo: z.number(),
  kind: z.enum(EJournalRevisionKind),
  actor: userRefSchema,
  at: momentSchema,
  reason: z.string(),
}) satisfies z.ZodType<IJournalRevision>;

/** Route 3.5: "Lịch sử sửa", newest first. */
export const journalRevisionsSchema = z.array(journalRevisionSchema);

const revisionSnapshotSchema = journalEntrySchema.pick({
  postingDate: true,
  documentDate: true,
  documentType: true,
  documentNumber: true,
  description: true,
  currencyCode: true,
  exchangeRate: true,
  template: true,
  totalAmount: true,
  lines: true,
  attachments: true,
  cashFlowLines: true,
}) satisfies z.ZodType<TJournalRevisionSnapshot>;

/** Route 3.6: "Xem bản chụp". */
export const journalRevisionDetailSchema = journalRevisionSchema.extend({
  before: revisionSnapshotSchema,
  after: revisionSnapshotSchema.nullable(),
}) satisfies z.ZodType<IJournalRevisionDetail>;

/** Routes 3.7 and 3.8: the files of the entry once changed. */
export const journalEntryAttachmentsSchema = z.object({
  version: z.number(),
  attachments: z.array(journalAttachmentSchema),
  missingAttachmentReasons: missingAttachmentReasonsSchema,
}) satisfies z.ZodType<IJournalEntryAttachments>;
