import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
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
  IJournalEntryDetail,
  IJournalEntryPreview,
  IJournalIssue,
  INextDocumentNumber,
  IPostedJournalEntry,
  ISavedJournalEntry,
} from '@finny/shared';
import { z } from 'zod';
import { codedRefSchema } from './schemas';

/**
 * The answers of the FIN-13 journal routes, checked against the contract of @finny/shared with
 * strict objects: a field the backend adds or drops on one side only fails here.
 */
const daySchema = z.iso.date();
const momentSchema = z.iso.datetime();
const userRefSchema = z.strictObject({ id: z.uuid(), name: z.string() });
const paramSchema = z.union([z.string(), z.number(), z.null(), z.array(z.string())]);

export const journalIssueSchema = z.strictObject({
  code: z.string(),
  severity: z.enum(EJournalIssueSeverity),
  lineNo: z.number().int().optional(),
  pairNo: z.number().int().optional(),
  side: z.enum(EEntrySide).optional(),
  field: z.string().optional(),
  entryId: z.uuid().optional(),
  params: z.record(z.string(), paramSchema).optional(),
}) satisfies z.ZodType<Omit<IJournalIssue, 'code'>>;

const noticeSchema = z.strictObject({
  code: z.enum(EJournalNoticeCode),
  lineNo: z.number().int().optional(),
  params: z.record(z.string(), paramSchema).optional(),
});

const lineSchema = z.strictObject({
  id: z.uuid(),
  lineNo: z.number().int().positive(),
  pairNo: z.number().int().nullable(),
  account: codedRefSchema,
  debit: z.number().int().nonnegative(),
  credit: z.number().int().nonnegative(),
  partner: codedRefSchema.nullable(),
  employee: codedRefSchema.nullable(),
  department: codedRefSchema.nullable(),
  expenseItem: codedRefSchema.nullable(),
  project: codedRefSchema.nullable(),
  projectItem: codedRefSchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  dueDate: daySchema.nullable(),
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
});

const attachmentSchema = z.strictObject({
  id: z.uuid(),
  storedFileId: z.uuid(),
  fileName: z.string(),
  byteSize: z.number().int().nonnegative(),
  purpose: z.enum(EJournalAttachmentPurpose),
  fileCategory: z.string().nullable(),
  note: z.string().nullable(),
  attachedBy: userRefSchema,
  attachedAt: momentSchema,
  version: z.number().int().nonnegative(),
});

const cashFlowPreviewSchema = z.strictObject({
  lineNo: z.number().int().positive(),
  groupNo: z.number().int().positive(),
  partNo: z.number().int().positive(),
  direction: z.enum(ECashFlowDirection),
  amount: z.number().int().positive(),
  contraAccountText: z.string(),
  classification: z.enum(ECashFlowClassification),
  indicator: codedRefSchema.nullable(),
  source: z.enum(ECashFlowIndicatorSource),
});

const cashFlowLineSchema = cashFlowPreviewSchema.extend({
  id: z.uuid(),
  version: z.number().int().nonnegative(),
});

export const journalEntrySchema = z.strictObject({
  id: z.uuid(),
  status: z.enum(EJournalEntryStatus),
  kind: z.enum(EJournalEntryKind),
  origin: z.enum(EJournalEntryOrigin),
  postingDate: daySchema,
  documentDate: daySchema.nullable(),
  documentType: codedRefSchema.nullable(),
  documentNumber: z.string().nullable(),
  expectedDocumentNumber: z.string().nullable(),
  documentNumberSource: z.enum(EDocumentNumberSource),
  description: z.string(),
  currencyCode: z.string(),
  exchangeRate: z.string().regex(/^\d+\.\d{6}$/),
  template: codedRefSchema.nullable(),
  inputMode: z.enum(EJournalEntryInputMode),
  entryNumber: z.string().nullable(),
  // Not `int()`: a total can be past the largest number that takes, 2^53.
  totalAmount: z.number().positive().refine(Number.isInteger),
  reversesEntryId: z.uuid().nullable(),
  reversalBasis: z.string().nullable(),
  copiedFromEntryId: z.uuid().nullable(),
  copyKind: z.enum(EJournalEntryCopyKind).nullable(),
  revisionCount: z.number().int().nonnegative(),
  version: z.number().int().nonnegative(),
  createdBy: userRefSchema,
  createdAt: momentSchema,
  updatedBy: userRefSchema.nullable(),
  updatedAt: momentSchema,
  postedBy: userRefSchema.nullable(),
  postedAt: momentSchema.nullable(),
  cancelledBy: userRefSchema.nullable(),
  cancelledAt: momentSchema.nullable(),
  cancelReason: z.string().nullable(),
  lines: z.array(lineSchema),
  attachments: z.array(attachmentSchema),
  cashFlowLines: z.array(cashFlowLineSchema),
  missingAttachmentReasons: z.array(z.enum(EMissingAttachmentReason)),
});

const issuesSchema = z.array(journalIssueSchema);

export const savedJournalEntrySchema = z.strictObject({
  entry: journalEntrySchema,
  issues: issuesSchema,
  notices: z.array(noticeSchema),
  postResult: z
    .strictObject({ posted: z.boolean(), code: z.string().nullable(), issues: issuesSchema })
    .nullable(),
}) satisfies z.ZodType<Omit<ISavedJournalEntry, 'entry' | 'issues' | 'postResult'>>;

export const postedJournalEntrySchema = z.strictObject({
  entry: journalEntrySchema,
  notices: z.array(noticeSchema),
}) satisfies z.ZodType<Omit<IPostedJournalEntry, 'entry'>>;

export const journalEntryPreviewSchema = z.strictObject({
  issues: issuesSchema,
  lines: z.array(
    z.strictObject({
      lineNo: z.number().int().positive(),
      debit: z.number().int().nonnegative(),
      credit: z.number().int().nonnegative(),
      contraAccountText: z.string(),
      suggestedBookRate: z.string().nullable(),
      roundingAdjusted: z.boolean(),
    }),
  ),
  cashFlowLines: z.array(cashFlowPreviewSchema),
  missingAttachmentReasons: z.array(z.enum(EMissingAttachmentReason)),
}) satisfies z.ZodType<Omit<IJournalEntryPreview, 'issues'>>;

export const nextDocumentNumberSchema = z.strictObject({
  number: z.string().nullable(),
  cycleKey: z.string().nullable(),
  sequenceClosed: z.boolean(),
  lastIssuedNumber: z.string().nullable(),
}) satisfies z.ZodType<INextDocumentNumber>;

export const journalEntryDetailSchema = journalEntrySchema.extend({
  period: z.strictObject({
    id: z.uuid(),
    fiscalYear: z.number().int(),
    startDate: daySchema,
    endDate: daySchema,
    isLocked: z.boolean(),
  }),
  needsMisaReexport: z.boolean(),
  related: z.array(
    z.strictObject({
      relation: z.enum(EJournalEntryRelation),
      id: z.uuid(),
      entryNumber: z.string().nullable(),
      status: z.enum(EJournalEntryStatus),
      kind: z.enum(EJournalEntryKind),
      postingDate: daySchema,
      reason: z.string().nullable(),
    }),
  ),
  payrollImport: z.strictObject({ id: z.uuid(), salaryMonth: z.string() }).nullable(),
  entryImport: z
    .strictObject({
      lines: z.array(
        z.strictObject({
          lineId: z.uuid(),
          rowNo: z.number().int().min(2),
          misaAccountCode: z.string().nullable(),
        }),
      ),
      marks: z.array(
        z.strictObject({
          id: z.uuid(),
          lineId: z.uuid().nullable(),
          fileName: z.string().nullable(),
          rowNo: z.number().int().min(2),
          code: z.enum(EEntryImportMarkCode),
          params: z.record(
            z.string(),
            z.union([z.string(), z.number(), z.null(), z.array(z.string())]),
          ),
          canBeDismissed: z.boolean(),
        }),
      ),
      issues: z.array(
        z.strictObject({
          lineId: z.uuid().nullable(),
          rowNo: z.number().int().min(2),
          fileName: z.string().nullable(),
          issue: journalIssueSchema.extend({
            code: z.enum({ ...EJournalIssueCode, ...EJournalBlockerCode }),
          }),
        }),
      ),
      openCount: z.number().int().min(0),
    })
    .nullable(),
  allowedActions: z.array(z.enum(EJournalEntryAction)),
}) satisfies z.ZodType<Omit<IJournalEntryDetail, keyof typeof journalEntrySchema.shape>>;

/** The body of a refusal that lists everything wrong (`details[]`). */
export const issuesRefusalSchema = z.looseObject({
  code: z.string(),
  details: issuesSchema,
});
