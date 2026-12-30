import {
  EEntryImportAskCode,
  EEntryImportColumn,
  EEntryImportFaultCode,
  EEntryImportFileIssueCode,
  EEntryImportMarkCode,
  EEntryImportMergeRefusal,
  EEntryImportReminderCode,
  EEntryImportStatus,
  EEntryImportUnkeptReason,
  EEntrySide,
  EJournalEntryStatus,
  EMergedRowsState,
  ENTRY_IMPORT_TEMPLATE_COLUMNS,
  ICancelledEntryImport,
  IEntryImport,
  IEntryImportCheckRef,
  IEntryImportDetail,
  IEntryImportErrorFile,
  IEntryImportFileIssue,
  IEntryImportIssue,
  IEntryImportListEntry,
  IEntryImportPosting,
  IEntryImportReview,
  IEntryImportSkippedDocument,
  IMadeEntryImport,
  IPostedEntryImport,
} from '@finny/shared';
import { z } from 'zod';
import { journalIssueSchema } from './journal-schemas';
import { codedRefSchema } from './schemas';

/** The answers of the routes of UC 4.17 against the contract of @finny/shared, as strict objects. */
export const entryImportCheckRefSchema = z.strictObject({
  id: z.uuid(),
  fileName: z.string(),
}) satisfies z.ZodType<IEntryImportCheckRef>;

const paramsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null(), z.array(z.string())]),
);
const rowNoSchema = z.number().int().min(2);

const findingSchema = <TCode extends string>(code: z.ZodType<TCode>) =>
  z.strictObject({ rowNo: rowNoSchema, code, params: paramsSchema });

const skippedDocumentSchema = z.strictObject({
  documentNumber: z.string().nullable(),
  rowNos: z.array(rowNoSchema).min(1),
  faults: z.array(findingSchema(z.enum(EEntryImportFaultCode))).min(1),
  // An amount of 0 is a fault, which leaves its document out with a total of 0.
  totalAmount: z.number().int().nonnegative().nullable(),
}) satisfies z.ZodType<IEntryImportSkippedDocument>;

const askRowsSchema = z.array(
  z.strictObject({
    rowNo: rowNoSchema,
    side: z.enum(EEntrySide),
    documentNumber: z.string().nullable(),
    amount: z.number().int().positive(),
    account: codedRefSchema.nullable(),
  }),
);

export const entryImportReviewSchema = z.strictObject({
  id: z.uuid(),
  fileName: z.string(),
  fromMonth: z.string().nullable(),
  toMonth: z.string().nullable(),
  rowCount: z.number().int().positive(),
  documentCount: z.number().int().positive(),
  entryCount: z.number().int().nonnegative(),
  asks: z.array(
    z.strictObject({
      code: z.enum(EEntryImportAskCode),
      accountCode: z.string().nullable(),
      accountName: z.string().nullable(),
      suggestedCode: z.string().nullable(),
      account: codedRefSchema.nullable(),
      rows: askRowsSchema,
      isAnswered: z.boolean(),
    }),
  ),
  matches: z.array(
    z.strictObject({
      misaAccountCode: z.string().min(1),
      accountName: z.string().nullable(),
      account: codedRefSchema,
      rows: askRowsSchema,
    }),
  ),
  duplicates: z.array(
    z.strictObject({
      rowNo: rowNoSchema,
      documentNumber: z.string(),
      voucherTypeName: z.string(),
      year: z.number().int(),
      documentDate: z.iso.date(),
      postingDate: z.iso.date(),
      postedEntryNumbers: z.array(z.string()),
      drafts: z.array(
        z.strictObject({
          id: z.uuid(),
          importFileName: z.string().nullable(),
          documentDate: z.iso.date(),
          postingDate: z.iso.date(),
          totalAmount: z.number().int().positive().nullable(),
          refusal: z.enum(EEntryImportMergeRefusal).nullable(),
        }),
      ),
      mergedInto: z.uuid().nullable(),
    }),
  ),
  duplicatesKey: z.string().length(64),
  reminders: z.array(findingSchema(z.enum(EEntryImportReminderCode))),
  unkeptChoices: z.array(
    z.strictObject({
      reason: z.enum(EEntryImportUnkeptReason),
      misaAccountCode: z.string(),
      accountCode: z.string().nullable(),
      companyName: z.string().nullable(),
    }),
  ),
  unusedValues: z.array(
    z.strictObject({
      column: z.enum(EEntryImportColumn),
      accountCodes: z.array(z.string()),
      rows: z.array(z.strictObject({ rowNo: rowNoSchema, value: z.string() })),
    }),
  ),
  marks: z.array(findingSchema(z.enum(EEntryImportMarkCode))),
  skipped: z.array(skippedDocumentSchema),
}) satisfies z.ZodType<IEntryImportReview>;

export const entryImportCheckAnswerSchema = z.union([
  z.strictObject({ entryImportId: z.null(), review: entryImportReviewSchema }),
  z.strictObject({ entryImportId: z.uuid(), review: z.null() }),
]);

export const madeEntryImportSchema = z.strictObject({
  id: z.uuid(),
  fileName: z.string(),
  entryCount: z.number().int().nonnegative(),
  mergedCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IMadeEntryImport>;

const userRefSchema = z.strictObject({ id: z.uuid(), name: z.string() });

export const entryImportSchema = z.strictObject({
  id: z.uuid(),
  fileName: z.string(),
  fromMonth: z.string().nullable(),
  toMonth: z.string().nullable(),
  createdBy: userRefSchema,
  createdAt: z.iso.datetime(),
  status: z.enum(EEntryImportStatus),
  entryCount: z.number().int().nonnegative(),
  draftCount: z.number().int().nonnegative(),
  postedCount: z.number().int().nonnegative(),
  version: z.number().int().nonnegative(),
}) satisfies z.ZodType<IEntryImport>;

const entryImportPostingSchema = z.strictObject({
  postedCount: z.number().int().positive(),
  entryNumbers: z.array(z.strictObject({ first: z.string(), last: z.string() })).min(1),
}) satisfies z.ZodType<IEntryImportPosting>;

export const postedEntryImportSchema = z.strictObject({
  entryImport: entryImportSchema,
  posting: entryImportPostingSchema.nullable(),
}) satisfies z.ZodType<IPostedEntryImport>;

export const cancelledEntryImportSchema = z.strictObject({
  entryImport: entryImportSchema,
  cancelledCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<ICancelledEntryImport>;

export const entryImportIssueSchema = z.strictObject({
  entryId: z.uuid(),
  documentNumber: z.string().nullable(),
  rowNo: rowNoSchema,
  fileName: z.string().nullable(),
  issue: journalIssueSchema,
}) satisfies z.ZodType<Omit<IEntryImportIssue, 'issue'>>;

export const entryImportDetailSchema = entryImportSchema.extend({
  rowCount: z.number().int().positive(),
  documentCount: z.number().int().positive(),
  totalAmount: z.number().int().nonnegative().nullable(),
  payrollMasked: z.boolean(),
  skipped: z.array(skippedDocumentSchema),
  merged: z.array(
    z.strictObject({
      documentNumber: z.string(),
      rowNos: z.array(rowNoSchema).min(1),
      totalAmount: z.number().int().positive().nullable(),
      entry: z
        .strictObject({
          id: z.uuid(),
          entryNumber: z.string().nullable(),
          documentNumber: z.string().nullable(),
          status: z.enum(EJournalEntryStatus),
        })
        .nullable(),
      rowsState: z.enum(EMergedRowsState),
    }),
  ),
  takenIn: z.array(z.strictObject({ documentNumber: z.string().nullable(), fileName: z.string() })),
  hasPayrollImport: z.boolean(),
  lastPostedBy: userRefSchema.nullable(),
  lastPostedAt: z.iso.datetime().nullable(),
  lastPosting: entryImportPostingSchema.nullable(),
  cancelledBy: userRefSchema.nullable(),
  cancelledAt: z.iso.datetime().nullable(),
  cancelReason: z.string().nullable(),
}) satisfies z.ZodType<IEntryImportDetail>;

export const entryImportListEntrySchema = z.strictObject({
  id: z.uuid(),
  rowNo: rowNoSchema,
  entryNumber: z.string().nullable(),
  documentNumber: z.string().nullable(),
  postingDate: z.iso.date(),
  description: z.string(),
  totalAmount: z.number().int().positive().nullable(),
  status: z.enum(EJournalEntryStatus),
}) satisfies z.ZodType<IEntryImportListEntry>;

export const entryImportErrorFileSchema = z.strictObject({
  fileName: z.string(),
  skipped: z.array(skippedDocumentSchema),
  rows: z.array(
    z.strictObject({
      rowNo: rowNoSchema,
      cells: z
        .array(z.union([z.string(), z.number(), z.null()]))
        .length(ENTRY_IMPORT_TEMPLATE_COLUMNS.length),
    }),
  ),
}) satisfies z.ZodType<IEntryImportErrorFile>;

/** The body of `ENTRY_IMPORT_FILE_INVALID`. */
export const entryFileRefusalSchema = z.looseObject({
  code: z.string(),
  details: z.tuple([
    z.strictObject({
      code: z.enum(EEntryImportFileIssueCode),
      params: paramsSchema,
    }) satisfies z.ZodType<IEntryImportFileIssue>,
  ]),
});
