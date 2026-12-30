import {
  EExchangeRateType,
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  EJournalHistoryAction,
  EMisaEntryLabel,
  EMisaEntryState,
  EPostingSuggestionKind,
  IBookRate,
  ICancelledEntriesPrint,
  IGeneralJournalLine,
  IGeneralJournalMeta,
  IGeneralJournalPrint,
  IJournalEntryCopy,
  IJournalEntryListItem,
  IJournalEntryPrint,
  IJournalHistoryEntry,
  IMisaEntryStanding,
  IPartnerTerms,
  IPostingSuggestions,
  IUploadedJournalFile,
  OFF_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { z } from 'zod';
import { journalEntryDetailSchema } from './journal-schemas';
import { codedRefSchema, pageMetaSchema } from './schemas';

/**
 * The answers of the FIN-13 reads around the form and the books, as the schemas of
 * `finny_fe/src/features/journal/schemas.ts` and `journal-book/schemas.ts` parse them, with strict
 * objects: a field the backend adds or drops on one side only fails here.
 */
const daySchema = z.iso.date();
const momentSchema = z.iso.datetime();
const userRefSchema = z.strictObject({ id: z.uuid(), name: z.string() });

const copyLineSchema = z.strictObject({
  lineNo: z.number().int().positive(),
  pairNo: z.number().int().nullable(),
  account: codedRefSchema.nullable(),
  debit: z.number().int().nonnegative(),
  credit: z.number().int().nonnegative(),
  partner: codedRefSchema.nullable(),
  employee: codedRefSchema.nullable(),
  department: codedRefSchema.nullable(),
  expenseItem: codedRefSchema.nullable(),
  project: codedRefSchema.nullable(),
  projectItem: codedRefSchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  dueDate: z.null(),
  foreignAmount: z.string().nullable(),
  lineExchangeRate: z.string().nullable(),
  rateType: z.enum(EExchangeRateType).nullable(),
  rateOverrideReason: z.string().nullable(),
  description: z.string().nullable(),
});

export const journalEntryCopySchema = z.strictObject({
  copiedFromEntryId: z.uuid(),
  copyKind: z.enum(EJournalEntryCopyKind),
  postingDate: daySchema,
  documentDate: daySchema.nullable(),
  documentType: codedRefSchema.nullable(),
  description: z.string(),
  currencyCode: z.string(),
  exchangeRate: z.string(),
  template: codedRefSchema.nullable(),
  inputMode: z.enum(EJournalEntryInputMode),
  lines: z.array(copyLineSchema),
  clearedFields: z.array(z.strictObject({ lineNo: z.number().nullable(), field: z.string() })),
}) satisfies z.ZodType<IJournalEntryCopy>;

export const postingSuggestionsSchema = z.strictObject({
  suggestions: z
    .array(
      z.discriminatedUnion('kind', [
        z.strictObject({
          kind: z.literal(EPostingSuggestionKind.History),
          debitAccount: codedRefSchema,
          creditAccount: codedRefSchema,
          useCount: z.number().int().positive(),
          lastUsedAt: momentSchema,
        }),
        z.strictObject({
          kind: z.literal(EPostingSuggestionKind.Template),
          template: codedRefSchema,
          lines: z.array(
            z.strictObject({ debitAccount: codedRefSchema, creditAccount: codedRefSchema }),
          ),
        }),
      ]),
    )
    .max(5),
  lastExpenseItem: codedRefSchema.nullable(),
}) satisfies z.ZodType<IPostingSuggestions>;

export const bookRateSchema = z.strictObject({
  rate: z.string().nullable(),
  foreignBalance: z.string(),
  balance: z.number().int(),
}) satisfies z.ZodType<IBookRate>;

export const partnerTermsSchema = z.array(
  z.strictObject({
    partnerId: z.uuid(),
    receivableCreditDays: z.number().int().nullable(),
    payableCreditDays: z.number().int().nullable(),
    defaultAccountId: z.uuid().nullable(),
  }),
) satisfies z.ZodType<IPartnerTerms[]>;

export const uploadedJournalFileSchema = z.strictObject({
  storedFileId: z.uuid(),
  fileName: z.string(),
  byteSize: z.number().int().positive(),
  duplicateOf: z.strictObject({ storedFileId: z.uuid(), fileName: z.string() }).nullable(),
}) satisfies z.ZodType<IUploadedJournalFile>;

export const misaStandingSchema = z.strictObject({
  state: z.enum(EMisaEntryState),
  labels: z.array(z.enum(EMisaEntryLabel)),
}) satisfies z.ZodType<IMisaEntryStanding>;

export const generalJournalLineSchema = z.strictObject({
  entryId: z.uuid(),
  entryNumber: z.string(),
  lineNo: z.number().int().positive(),
  lineId: z.uuid(),
  postingDate: daySchema,
  documentNumber: z.string(),
  documentDate: daySchema,
  description: z.string().nullable(),
  account: codedRefSchema,
  contraAccountText: z.string(),
  debit: z.number().int().nonnegative(),
  credit: z.number().int().nonnegative(),
  postedAt: momentSchema,
  missingAttachment: z.boolean(),
  needsMisaReexport: z.boolean(),
  payrollMasked: z.boolean(),
  misa: misaStandingSchema.nullable(),
}) satisfies z.ZodType<IGeneralJournalLine>;

export const generalJournalMetaSchema = pageMetaSchema.extend({
  range: z.strictObject({ from: daySchema, to: daySchema }),
  totalDebit: z.number().int(),
  totalCredit: z.number().int(),
  includesHiddenPay: z.boolean(),
  needsMisaReexportCount: z.number().int().nonnegative(),
  companyHasEntries: z.boolean(),
  canExportMisa: z.boolean(),
}) satisfies z.ZodType<IGeneralJournalMeta>;

export const journalEntryListItemSchema = z.strictObject({
  id: z.uuid(),
  status: z.enum(OFF_BOOK_ENTRY_STATUSES),
  entryNumber: z.string().nullable(),
  postingDate: daySchema,
  documentNumber: z.string().nullable(),
  expectedDocumentNumber: z.string().nullable(),
  description: z.string().nullable(),
  totalAmount: z.number().int().positive(),
  cancelledBy: userRefSchema.nullable(),
  cancelledAt: momentSchema.nullable(),
  cancelReason: z.string().nullable(),
  needsMisaReexport: z.boolean(),
  payrollMasked: z.boolean(),
}) satisfies z.ZodType<IJournalEntryListItem>;

export const printHeadShape = {
  companyName: z.string(),
  printedBy: z.string(),
  printedAt: momentSchema,
};

export const generalJournalPrintSchema = z.strictObject({
  ...printHeadShape,
  range: z.strictObject({ from: daySchema, to: daySchema }),
  filters: z.strictObject({
    account: codedRefSchema.nullable(),
    documentType: codedRefSchema.nullable(),
    partner: codedRefSchema.nullable(),
    employee: codedRefSchema.nullable(),
    createdBy: userRefSchema.nullable(),
  }),
  hasOpenPeriod: z.boolean(),
  lines: z.array(
    z.strictObject({
      entryId: z.uuid(),
      entryNumber: z.string(),
      lineNo: z.number().int().positive(),
      postingDate: daySchema,
      documentNumber: z.string(),
      description: z.string().nullable(),
      accountCode: z.string(),
      debit: z.number().int().nonnegative(),
      credit: z.number().int().nonnegative(),
    }),
  ),
  totalDebit: z.number().int(),
  totalCredit: z.number().int(),
  includesHiddenPay: z.boolean(),
}) satisfies z.ZodType<IGeneralJournalPrint>;

export const journalEntryPrintSchema = z.strictObject({
  ...printHeadShape,
  entry: journalEntryDetailSchema,
}) satisfies z.ZodType<IJournalEntryPrint>;

export const cancelledEntriesPrintSchema = z.strictObject({
  ...printHeadShape,
  fiscalYear: z.number().int(),
  entries: z.array(
    z.strictObject({
      id: z.uuid(),
      entryNumber: z.string().nullable(),
      postingDate: daySchema,
      documentTypeName: z.string().nullable(),
      documentNumber: z.string().nullable(),
      description: z.string().nullable(),
      totalAmount: z.number().int().positive(),
      cancelledBy: userRefSchema.nullable(),
      cancelledAt: momentSchema.nullable(),
      cancelReason: z.string().nullable(),
    }),
  ),
}) satisfies z.ZodType<ICancelledEntriesPrint>;

export const journalHistorySchema = z.array(
  z.strictObject({
    id: z.string(),
    action: z.enum(EJournalHistoryAction),
    actor: userRefSchema.nullable(),
    at: momentSchema,
  }) satisfies z.ZodType<IJournalHistoryEntry>,
);
