import {
  EApiErrorCode,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EDocumentNumberSource,
  EEntrySide,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalBlockerCode,
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalNoticeCode,
  EMissingAttachmentReason,
  EPostingSuggestionKind,
  EReconciliationRunKind,
} from '@finny/shared';
import { z } from 'zod';

import { codedRefSchema, userRefSchema } from '@/lib';

import type {
  IAccountingOverview,
  IBookRate,
  ICashFlowLine,
  ICashFlowLinePreview,
  IJournalAttachment,
  IJournalEntry,
  IJournalEntryCopy,
  IJournalEntryLine,
  IJournalEntryPreview,
  IJournalIssue,
  IJournalLinePreview,
  IJournalNotice,
  INextDocumentNumber,
  IPostedJournalEntry,
  IPostingSuggestions,
  ISavedJournalEntry,
  IUploadedJournalFile,
} from '@finny/shared';

const issueParamsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null(), z.array(z.string())]),
);

/** One thing wrong with an entry: in the answer of a save, and in `details` of a refusal. */
export const journalIssueSchema = z.object({
  code: z.union([z.enum(EJournalIssueCode), z.enum(EJournalBlockerCode)]),
  severity: z.enum(EJournalIssueSeverity),
  lineNo: z.number().optional(),
  pairNo: z.number().optional(),
  side: z.enum(EEntrySide).optional(),
  field: z.string().optional(),
  entryId: z.string().optional(),
  params: issueParamsSchema.optional(),
}) satisfies z.ZodType<IJournalIssue>;

const journalNoticeSchema = z.object({
  code: z.enum(EJournalNoticeCode),
  lineNo: z.number().optional(),
  params: issueParamsSchema.optional(),
}) satisfies z.ZodType<IJournalNotice>;

const journalEntryLineSchema = z.object({
  id: z.string(),
  lineNo: z.number(),
  pairNo: z.number().nullable(),
  account: codedRefSchema,
  debit: z.number(),
  credit: z.number(),
  partner: codedRefSchema.nullable(),
  employee: codedRefSchema.nullable(),
  department: codedRefSchema.nullable(),
  expenseItem: codedRefSchema.nullable(),
  project: codedRefSchema.nullable(),
  projectItem: codedRefSchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  dueDate: z.string().nullable(),
  foreignAmount: z.string().nullable(),
  lineExchangeRate: z.string().nullable(),
  rateType: z.enum(EExchangeRateType).nullable(),
  rateBank: codedRefSchema.nullable(),
  exchangeRateId: z.string().nullable(),
  rateDate: z.string().nullable(),
  suggestedBookRate: z.string().nullable(),
  rateOverrideReason: z.string().nullable(),
  description: z.string().nullable(),
  contraAccountText: z.string(),
  roundingAdjusted: z.boolean(),
}) satisfies z.ZodType<IJournalEntryLine>;

const journalAttachmentSchema = z.object({
  id: z.string(),
  storedFileId: z.string(),
  fileName: z.string(),
  byteSize: z.number(),
  purpose: z.enum(EJournalAttachmentPurpose),
  fileCategory: z.string().nullable(),
  note: z.string().nullable(),
  attachedBy: userRefSchema,
  attachedAt: z.string(),
  version: z.number(),
}) satisfies z.ZodType<IJournalAttachment>;

const cashFlowLinePreviewSchema = z.object({
  lineNo: z.number(),
  groupNo: z.number(),
  partNo: z.number(),
  direction: z.enum(ECashFlowDirection),
  amount: z.number(),
  contraAccountText: z.string(),
  classification: z.enum(ECashFlowClassification),
  indicator: codedRefSchema.nullable(),
  source: z.enum(ECashFlowIndicatorSource),
}) satisfies z.ZodType<ICashFlowLinePreview>;

const cashFlowLineSchema = cashFlowLinePreviewSchema.extend({
  id: z.string(),
  version: z.number(),
}) satisfies z.ZodType<ICashFlowLine>;

const missingAttachmentReasonsSchema = z.array(z.enum(EMissingAttachmentReason));

const journalEntrySchema = z.object({
  id: z.string(),
  status: z.enum(EJournalEntryStatus),
  kind: z.enum(EJournalEntryKind),
  origin: z.enum(EJournalEntryOrigin),
  postingDate: z.string(),
  documentDate: z.string().nullable(),
  documentType: codedRefSchema.nullable(),
  documentNumber: z.string().nullable(),
  expectedDocumentNumber: z.string().nullable(),
  documentNumberSource: z.enum(EDocumentNumberSource),
  description: z.string(),
  currencyCode: z.string(),
  exchangeRate: z.string(),
  exchangeRateId: z.string().nullable(),
  rateBank: codedRefSchema.nullable(),
  rateDate: z.string().nullable(),
  template: codedRefSchema.nullable(),
  inputMode: z.enum(EJournalEntryInputMode),
  entryNumber: z.string().nullable(),
  totalAmount: z.number(),
  reversesEntryId: z.string().nullable(),
  reversalBasis: z.string().nullable(),
  copiedFromEntryId: z.string().nullable(),
  copyKind: z.enum(EJournalEntryCopyKind).nullable(),
  revisionCount: z.number(),
  version: z.number(),
  createdBy: userRefSchema,
  createdAt: z.string(),
  updatedBy: userRefSchema.nullable(),
  updatedAt: z.string(),
  postedBy: userRefSchema.nullable(),
  postedAt: z.string().nullable(),
  cancelledBy: userRefSchema.nullable(),
  cancelledAt: z.string().nullable(),
  cancelReason: z.string().nullable(),
  lines: z.array(journalEntryLineSchema),
  attachments: z.array(journalAttachmentSchema),
  cashFlowLines: z.array(cashFlowLineSchema),
  missingAttachmentReasons: missingAttachmentReasonsSchema,
}) satisfies z.ZodType<IJournalEntry>;

export const savedJournalEntrySchema = z.object({
  entry: journalEntrySchema,
  issues: z.array(journalIssueSchema),
  notices: z.array(journalNoticeSchema),
  postResult: z
    .object({
      posted: z.boolean(),
      code: z.enum(EApiErrorCode).nullable(),
      issues: z.array(journalIssueSchema),
    })
    .nullable(),
}) satisfies z.ZodType<ISavedJournalEntry>;

export const postedJournalEntrySchema = z.object({
  entry: journalEntrySchema,
  notices: z.array(journalNoticeSchema),
}) satisfies z.ZodType<IPostedJournalEntry>;

const journalLinePreviewSchema = journalEntryLineSchema.pick({
  lineNo: true,
  debit: true,
  credit: true,
  contraAccountText: true,
  suggestedBookRate: true,
  roundingAdjusted: true,
}) satisfies z.ZodType<IJournalLinePreview>;

export const journalEntryPreviewSchema = z.object({
  issues: z.array(journalIssueSchema),
  lines: z.array(journalLinePreviewSchema),
  cashFlowLines: z.array(cashFlowLinePreviewSchema),
  missingAttachmentReasons: missingAttachmentReasonsSchema,
}) satisfies z.ZodType<IJournalEntryPreview>;

export const journalEntryCopySchema = journalEntrySchema
  .pick({
    postingDate: true,
    documentDate: true,
    documentType: true,
    description: true,
    currencyCode: true,
    exchangeRate: true,
    exchangeRateId: true,
    rateBank: true,
    rateDate: true,
    template: true,
    inputMode: true,
  })
  .extend({
    copiedFromEntryId: z.string(),
    copyKind: z.enum(EJournalEntryCopyKind),
    lines: z.array(
      journalEntryLineSchema.omit({
        id: true,
        suggestedBookRate: true,
        contraAccountText: true,
        roundingAdjusted: true,
      }),
    ),
    clearedFields: z.array(z.object({ lineNo: z.number().nullable(), field: z.string() })),
  }) satisfies z.ZodType<IJournalEntryCopy>;

export const nextDocumentNumberSchema = z.object({
  number: z.string().nullable(),
  cycleKey: z.string().nullable(),
  sequenceClosed: z.boolean(),
  lastIssuedNumber: z.string().nullable(),
}) satisfies z.ZodType<INextDocumentNumber>;

const accountPairSchema = z.object({
  debitAccount: codedRefSchema,
  creditAccount: codedRefSchema,
});

export const postingSuggestionsSchema = z.object({
  suggestions: z.array(
    z.discriminatedUnion('kind', [
      accountPairSchema.extend({
        kind: z.literal(EPostingSuggestionKind.History),
        useCount: z.number(),
        lastUsedAt: z.string(),
      }),
      z.object({
        kind: z.literal(EPostingSuggestionKind.Template),
        template: codedRefSchema,
        lines: z.array(accountPairSchema),
      }),
    ]),
  ),
  lastExpenseItem: codedRefSchema.nullable(),
}) satisfies z.ZodType<IPostingSuggestions>;

export const bookRateSchema = z.object({
  rate: z.string().nullable(),
  foreignBalance: z.string(),
  balance: z.number(),
}) satisfies z.ZodType<IBookRate>;

export const uploadedJournalFileSchema = z.object({
  storedFileId: z.string(),
  fileName: z.string(),
  byteSize: z.number(),
  duplicateOf: z.object({ storedFileId: z.string(), fileName: z.string() }).nullable(),
}) satisfies z.ZodType<IUploadedJournalFile>;

const calendarDaySchema = z.iso.date();

/** The "Kế toán" page (UC 4.7 bước 12). */
export const accountingOverviewSchema = z.object({
  periods: z.array(
    z.object({
      id: z.string(),
      startDate: calendarDaySchema,
      endDate: calendarDaySchema,
      isLocked: z.boolean(),
    }),
  ),
  currentPeriodId: z.string().nullable(),
  draftCount: z.number(),
  reconciliation: z.object({
    lastRun: z
      .object({ kind: z.enum(EReconciliationRunKind), finishedAt: z.iso.datetime() })
      .nullable(),
    openDiscrepancyCount: z.number(),
  }),
  catchUp: z.object({ from: calendarDaySchema, to: calendarDaySchema }).nullable(),
  payrollImportCount: z.number(),
  entryImportCount: z.number(),
}) satisfies z.ZodType<IAccountingOverview>;
