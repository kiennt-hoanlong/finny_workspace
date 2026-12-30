import {
  EApiErrorCode,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ECashSourceKind,
  EDocumentNumberSource,
  EEntryImportMarkCode,
  EEntrySide,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalBlockerCode,
  EJournalEntryAction,
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryRelation,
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
  IAccountingLookups,
  IAccountingOverview,
  IAccountingOverviewPeriod,
  IBookFilterLookups,
  IBookRate,
  ICashFlowLine,
  ICashFlowLinePreview,
  IEmployeeLookup,
  IJournalAttachment,
  IJournalEntry,
  IJournalEntryCopy,
  IJournalEntryDetail,
  IJournalEntryImportOrigin,
  IJournalEntryLine,
  IJournalEntryPreview,
  IJournalIssue,
  IJournalLinePreview,
  IJournalNotice,
  IJournalPostResult,
  INextDocumentNumber,
  IPartnerTerms,
  IPostedJournalEntry,
  IPostingSuggestions,
  ISavedJournalEntry,
  IUploadedJournalFile,
  TJournalEntryCopyLine,
} from '@finny/shared';

/** What the sentence of a finding quotes, by the names its code gives them. */
export const issueParamsSchema = z.record(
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

export const journalNoticeSchema = z.object({
  code: z.enum(EJournalNoticeCode),
  lineNo: z.number().optional(),
  params: issueParamsSchema.optional(),
}) satisfies z.ZodType<IJournalNotice>;

export const journalEntryLineSchema = z.object({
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
  suggestedBookRate: z.string().nullable(),
  rateOverrideReason: z.string().nullable(),
  description: z.string().nullable(),
  isDeductible: z.boolean().nullable(),
  contraAccountText: z.string(),
  roundingAdjusted: z.boolean(),
  payrollMasked: z.boolean(),
}) satisfies z.ZodType<IJournalEntryLine>;

export const journalAttachmentSchema = z.object({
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

export const cashFlowLineSchema = cashFlowLinePreviewSchema.extend({
  id: z.string(),
  version: z.number(),
}) satisfies z.ZodType<ICashFlowLine>;

export const missingAttachmentReasonsSchema = z.array(z.enum(EMissingAttachmentReason));

export const journalEntrySchema = z.object({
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

/** How the second step of "Lưu và ghi sổ", or of "Ghi đảo", went. */
export const journalPostResultSchema = z.object({
  posted: z.boolean(),
  code: z.enum(EApiErrorCode).nullable(),
  issues: z.array(journalIssueSchema),
}) satisfies z.ZodType<IJournalPostResult>;

export const savedJournalEntrySchema = z.object({
  entry: journalEntrySchema,
  issues: z.array(journalIssueSchema),
  notices: z.array(journalNoticeSchema),
  postResult: journalPostResultSchema.nullable(),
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

/**
 * What a line of an entry has and that of a copy has not. A field added to the lines is refused by
 * the compiler until it is said here, or given to the copies as well: left in the schema, it made
 * every copy the server answers an unreadable one.
 */
const NOT_ON_A_COPY = {
  id: true,
  suggestedBookRate: true,
  isDeductible: true,
  contraAccountText: true,
  roundingAdjusted: true,
  payrollMasked: true,
} as const satisfies Record<Exclude<keyof IJournalEntryLine, keyof TJournalEntryCopyLine>, true>;

export const journalEntryCopySchema = journalEntrySchema
  .pick({
    postingDate: true,
    documentDate: true,
    documentType: true,
    description: true,
    currencyCode: true,
    exchangeRate: true,
    template: true,
    inputMode: true,
  })
  .extend({
    copiedFromEntryId: z.string(),
    copyKind: z.enum(EJournalEntryCopyKind),
    lines: z.array(
      journalEntryLineSchema.omit(NOT_ON_A_COPY).extend({ account: codedRefSchema.nullable() }),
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

export const partnerTermsSchema = z.array(
  z.object({
    partnerId: z.string(),
    receivableCreditDays: z.number().nullable(),
    payableCreditDays: z.number().nullable(),
    // A server from before TASK-1300 does not tell: the author picks the account.
    defaultAccountId: z.string().nullable().default(null),
  }),
) satisfies z.ZodType<IPartnerTerms[]>;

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

export const accountingPeriodSchema = z.object({
  id: z.string(),
  fiscalYear: z.number(),
  startDate: calendarDaySchema,
  endDate: calendarDaySchema,
  isLocked: z.boolean(),
}) satisfies z.ZodType<IAccountingOverviewPeriod>;

/** The "Kế toán" page (UC 4.7 bước 12). */
export const accountingOverviewSchema = z.object({
  periods: z.array(accountingPeriodSchema),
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
  /** A backend from before UC 4.17 sends none, nor what an entry has from a file. */
  entryImportCount: z.number().default(0),
}) satisfies z.ZodType<IAccountingOverview>;

/** What an entry has from files of catch-up entries: the rows of its lines, and what they lack. */
const entryImportOriginSchema = z.object({
  lines: z.array(
    z.object({ lineId: z.string(), rowNo: z.number(), misaAccountCode: z.string().nullable() }),
  ),
  marks: z.array(
    z.object({
      id: z.string(),
      lineId: z.string().nullable(),
      fileName: z.string().nullable(),
      rowNo: z.number(),
      code: z.enum(EEntryImportMarkCode),
      params: issueParamsSchema,
      canBeDismissed: z.boolean(),
    }),
  ),
  issues: z.array(
    z.object({
      lineId: z.string().nullable(),
      rowNo: z.number(),
      fileName: z.string().nullable(),
      issue: journalIssueSchema,
    }),
  ),
  openCount: z.number(),
}) satisfies z.ZodType<IJournalEntryImportOrigin>;

/** `GET /journal-entries/:id`: the entry as its page shows it. */
export const journalEntryDetailSchema = journalEntrySchema.extend({
  period: accountingPeriodSchema,
  needsMisaReexport: z.boolean(),
  related: z.array(
    z.object({
      relation: z.enum(EJournalEntryRelation),
      id: z.string(),
      entryNumber: z.string().nullable(),
      status: z.enum(EJournalEntryStatus),
      kind: z.enum(EJournalEntryKind),
      postingDate: calendarDaySchema,
      reason: z.string().nullable(),
    }),
  ),
  payrollImport: z.object({ id: z.string(), salaryMonth: z.string() }).nullable(),
  entryImport: entryImportOriginSchema.nullable().default(null),
  allowedActions: z.array(z.enum(EJournalEntryAction)),
}) satisfies z.ZodType<IJournalEntryDetail>;

/** The FIN-02 catalogues the form and the filters choose from. */
export const accountingLookupsSchema = z.object({
  documentTypes: z.array(codedRefSchema),
  currencies: z.array(
    z.object({ code: z.string(), name: z.string(), decimals: z.number(), isBase: z.boolean() }),
  ),
  cashSources: z.array(
    codedRefSchema.extend({
      kind: z.enum(ECashSourceKind),
      currencyCode: z.string(),
      account: codedRefSchema,
    }),
  ),
  expenseItems: z.array(
    codedRefSchema.extend({
      parentId: z.string().nullable(),
      level: z.number(),
      isDeductible: z.boolean(),
    }),
  ),
  projects: z.array(
    codedRefSchema.extend({
      // The backend of the release before does not say it: nothing is marked then.
      subItems: z.array(codedRefSchema.extend({ isDeductible: z.boolean().default(true) })),
    }),
  ),
  cashFlowIndicators: z.array(codedRefSchema.extend({ isTotal: z.boolean() })),
}) satisfies z.ZodType<IAccountingLookups>;

const bookFilterOptionsSchema = z.array(codedRefSchema.extend({ isInUse: z.boolean() }));

/** The FIN-02 and FIN-01 catalogues the filters of the books choose from. */
export const bookFilterLookupsSchema = z.object({
  documentTypes: bookFilterOptionsSchema,
  departments: bookFilterOptionsSchema,
  expenseItems: bookFilterOptionsSchema,
  projects: bookFilterOptionsSchema,
  cashSources: bookFilterOptionsSchema,
  authors: z.array(userRefSchema),
}) satisfies z.ZodType<IBookFilterLookups>;

export const employeeLookupsSchema = z.array(
  codedRefSchema.extend({ department: codedRefSchema.nullable(), isResigned: z.boolean() }),
) satisfies z.ZodType<IEmployeeLookup[]>;
