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
  SALARY_MONTH_PATTERN,
} from '@finny/shared';
import { z } from 'zod';

import { issueParamsSchema, journalIssueSchema } from '@/features/journal';
import { codedRefSchema, paginatedSchema, userRefSchema } from '@/lib';

import type {
  ICancelledEntryImport,
  IEntryImport,
  IEntryImportCheckRef,
  IEntryImportDetail,
  IEntryImportErrorFile,
  IEntryImportIssue,
  IEntryImportListEntry,
  IEntryImportPosting,
  IEntryImportReview,
  IEntryImportSkippedDocument,
  IMadeEntryImport,
  IPostedEntryImport,
  TEntryImportCheckAnswer,
} from '@finny/shared';

const instantSchema = z.iso.datetime();
const daySchema = z.iso.date();
const monthSchema = z.string().regex(SALARY_MONTH_PATTERN);

/** Something said of a row of the file, whatever `code` it is of. */
const findingSchema = <TCode extends z.ZodType<string>>(code: TCode) =>
  z.object({ rowNo: z.number(), code, params: issueParamsSchema });

export const entryImportFileIssueSchema = z.object({
  code: z.enum(EEntryImportFileIssueCode),
  params: issueParamsSchema,
});

export const entryImportCheckRefSchema = z.object({
  id: z.string(),
  fileName: z.string(),
}) satisfies z.ZodType<IEntryImportCheckRef>;

const skippedDocumentSchema = z.object({
  documentNumber: z.string().nullable(),
  rowNos: z.array(z.number()),
  faults: z.array(findingSchema(z.enum(EEntryImportFaultCode))),
  totalAmount: z.number().nullable(),
}) satisfies z.ZodType<IEntryImportSkippedDocument>;

const askRowsSchema = z.array(
  z.object({
    rowNo: z.number(),
    side: z.enum(EEntrySide),
    documentNumber: z.string().nullable(),
    amount: z.number(),
    account: codedRefSchema.nullable(),
  }),
);

const accountAskSchema = z.object({
  code: z.enum(EEntryImportAskCode),
  accountCode: z.string().nullable(),
  accountName: z.string().nullable(),
  suggestedCode: z.string().nullable(),
  account: codedRefSchema.nullable(),
  rows: askRowsSchema,
  isAnswered: z.boolean(),
});

const matchedAccountSchema = z.object({
  misaAccountCode: z.string(),
  accountName: z.string().nullable(),
  account: codedRefSchema,
  rows: askRowsSchema,
});

const duplicateSchema = z.object({
  rowNo: z.number(),
  documentNumber: z.string(),
  voucherTypeName: z.string(),
  year: z.number(),
  documentDate: daySchema,
  postingDate: daySchema,
  postedEntryNumbers: z.array(z.string()),
  drafts: z.array(
    z.object({
      id: z.string(),
      importFileName: z.string().nullable(),
      documentDate: daySchema,
      postingDate: daySchema,
      totalAmount: z.number().nullable(),
      refusal: z.enum(EEntryImportMergeRefusal).nullable(),
    }),
  ),
  mergedInto: z.string().nullable(),
});

const reviewSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  fromMonth: monthSchema.nullable(),
  toMonth: monthSchema.nullable(),
  rowCount: z.number(),
  documentCount: z.number(),
  entryCount: z.number(),
  asks: z.array(accountAskSchema),
  matches: z.array(matchedAccountSchema),
  duplicates: z.array(duplicateSchema),
  duplicatesKey: z.string(),
  reminders: z.array(findingSchema(z.enum(EEntryImportReminderCode))),
  unkeptChoices: z.array(
    z.object({
      reason: z.enum(EEntryImportUnkeptReason),
      misaAccountCode: z.string(),
      accountCode: z.string().nullable(),
      companyName: z.string().nullable(),
    }),
  ),
  unusedValues: z.array(
    z.object({
      column: z.enum(EEntryImportColumn),
      accountCodes: z.array(z.string()),
      rows: z.array(z.object({ rowNo: z.number(), value: z.string() })),
    }),
  ),
  marks: z.array(findingSchema(z.enum(EEntryImportMarkCode))),
  skipped: z.array(skippedDocumentSchema),
}) satisfies z.ZodType<IEntryImportReview>;

/** `POST /entry-imports/checks/:id/review`: the check, or the import already made of it. */
export const entryImportCheckAnswerSchema = z.union([
  z.object({ entryImportId: z.null(), review: reviewSchema }),
  z.object({ entryImportId: z.string(), review: z.null() }),
]) satisfies z.ZodType<TEntryImportCheckAnswer>;

export const madeEntryImportSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  entryCount: z.number(),
  mergedCount: z.number(),
  skippedCount: z.number(),
}) satisfies z.ZodType<IMadeEntryImport>;

const entryImportSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  fromMonth: monthSchema.nullable(),
  toMonth: monthSchema.nullable(),
  createdBy: userRefSchema,
  createdAt: instantSchema,
  status: z.enum(EEntryImportStatus),
  entryCount: z.number(),
  draftCount: z.number(),
  postedCount: z.number(),
  version: z.number(),
}) satisfies z.ZodType<IEntryImport>;

export const entryImportPageSchema = paginatedSchema(entryImportSchema);

const postingSchema = z.object({
  postedCount: z.number(),
  entryNumbers: z.array(z.object({ first: z.string(), last: z.string() })),
}) satisfies z.ZodType<IEntryImportPosting>;

export const postedEntryImportSchema = z.object({
  entryImport: entryImportSchema,
  posting: postingSchema.nullable(),
}) satisfies z.ZodType<IPostedEntryImport>;

export const cancelledEntryImportSchema = z.object({
  entryImport: entryImportSchema,
  cancelledCount: z.number(),
}) satisfies z.ZodType<ICancelledEntryImport>;

export const entryImportDetailSchema = entryImportSchema.extend({
  rowCount: z.number(),
  documentCount: z.number(),
  totalAmount: z.number().nullable(),
  payrollMasked: z.boolean(),
  skipped: z.array(skippedDocumentSchema),
  merged: z.array(
    z.object({
      documentNumber: z.string(),
      rowNos: z.array(z.number()),
      totalAmount: z.number().nullable(),
      entry: z
        .object({
          id: z.string(),
          entryNumber: z.string().nullable(),
          documentNumber: z.string().nullable(),
          status: z.enum(EJournalEntryStatus),
        })
        .nullable(),
      rowsState: z.enum(EMergedRowsState),
    }),
  ),
  takenIn: z.array(z.object({ documentNumber: z.string().nullable(), fileName: z.string() })),
  hasPayrollImport: z.boolean(),
  lastPostedBy: userRefSchema.nullable(),
  lastPostedAt: instantSchema.nullable(),
  lastPosting: postingSchema.nullable(),
  cancelledBy: userRefSchema.nullable(),
  cancelledAt: instantSchema.nullable(),
  cancelReason: z.string().nullable(),
}) satisfies z.ZodType<IEntryImportDetail>;

const entryImportListEntrySchema = z.object({
  id: z.string(),
  rowNo: z.number(),
  entryNumber: z.string().nullable(),
  documentNumber: z.string().nullable(),
  postingDate: daySchema,
  description: z.string(),
  totalAmount: z.number().nullable(),
  status: z.enum(EJournalEntryStatus),
}) satisfies z.ZodType<IEntryImportListEntry>;

export const entryImportEntryPageSchema = paginatedSchema(entryImportListEntrySchema);

const entryImportIssueSchema = z.object({
  entryId: z.string(),
  documentNumber: z.string().nullable(),
  rowNo: z.number(),
  fileName: z.string().nullable(),
  issue: journalIssueSchema,
}) satisfies z.ZodType<IEntryImportIssue>;

export const entryImportIssuePageSchema = paginatedSchema(entryImportIssueSchema);

export const entryImportErrorFileSchema = z.object({
  fileName: z.string(),
  skipped: z.array(skippedDocumentSchema),
  rows: z.array(
    z.object({
      rowNo: z.number(),
      cells: z.array(z.union([z.string(), z.number(), z.null()])),
    }),
  ),
}) satisfies z.ZodType<IEntryImportErrorFile>;
