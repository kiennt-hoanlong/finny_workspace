import {
  EJournalEntryStatus,
  EPayrollImportColumn,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
  SALARY_MONTH_PATTERN,
} from '@finny/shared';
import { z } from 'zod';

import { journalIssueSchema } from '@/features/journal';
import { codedRefSchema, paginatedSchema, userRefSchema } from '@/lib';

import { readKnown } from './issues';

import type {
  ICancelledPayrollImport,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportEntryAmounts,
  IPayrollImportErrorRows,
  IPayrollImportMark,
  IPayrollImportSkippedEmployee,
  IPayrollImportSkipReason,
  IPayrollNumberRange,
  IPostedPayrollImport,
  TPayrollColumnTotals,
  TPayrollErrorCell,
} from '@finny/shared';

const instantSchema = z.iso.datetime();

const importFields = z.object({
  id: z.string(),
  salaryMonth: z.string().regex(SALARY_MONTH_PATTERN),
  fileName: z.string(),
  createdBy: userRefSchema,
  createdAt: instantSchema,
  employeeCount: z.number(),
  skippedCount: z.number(),
  // The backend of the release before answers without these two.
  entryCount: z.number().optional(),
  draftCount: z.number().optional(),
  status: z.enum(EPayrollImportStatus),
  totalAmount: z.number().nullable(),
  payrollMasked: z.boolean(),
  version: z.number(),
});

/** That backend posts an import as a whole: all of its entries are drafts, or none is. */
const fillCounts = <TImport extends z.output<typeof importFields>>(payrollImport: TImport) => {
  const { entryCount, draftCount, employeeCount, status } = payrollImport;
  const allDrafts = status === EPayrollImportStatus.Draft ? employeeCount : 0;
  return {
    ...payrollImport,
    entryCount: entryCount ?? employeeCount,
    draftCount: draftCount ?? allDrafts,
  };
};

/** One import, as the list and the upload answer it. */
export const payrollImportSchema = importFields.transform(
  fillCounts,
) satisfies z.ZodType<IPayrollImport>;

export const payrollImportPageSchema = paginatedSchema(payrollImportSchema);

/** Every amount column has its total: a column left out is an answer off the contract. */
const columnTotalsSchema = z.record(
  z.enum(PAYROLL_IMPORT_AMOUNT_COLUMNS),
  z.number(),
) satisfies z.ZodType<TPayrollColumnTotals>;

const entryAmountsSchema = z.object({
  salary: z.number().nullable(),
  allowance: z.number().nullable(),
  employeeInsurance: z.number(),
  personalIncomeTax: z.number(),
  netPay: z.number(),
}) satisfies z.ZodType<IPayrollImportEntryAmounts>;

const skipReasonSchema = z.object({
  code: z.enum(EPayrollImportSkipReason),
  field: z.enum(EPayrollImportColumn).optional(),
  params: journalIssueSchema.shape.params,
}) satisfies z.ZodType<IPayrollImportSkipReason>;

const skippedEmployeeSchema = z
  .object({
    lineNo: z.number(),
    employeeCode: z.string(),
    jobTitle: z.string().nullable(),
    reasons: z.array(skipReasonSchema).optional(),
    // What the backend of the release before says instead: one reason, and nothing it is about.
    reason: z.enum(EPayrollImportSkipReason).optional(),
  })
  .transform(({ reason, reasons = reason ? [{ code: reason }] : [], ...employee }) => ({
    ...employee,
    reasons,
  })) satisfies z.ZodType<IPayrollImportSkippedEmployee>;

const markSchema = z.object({
  entryId: z.string(),
  lineNo: z.number(),
  employeeCode: z.string().nullable(),
  code: z.enum(EPayrollImportMarkCode),
  params: journalIssueSchema.shape.params.unwrap(),
  canDismiss: z.boolean(),
}) satisfies z.ZodType<IPayrollImportMark>;

export const payrollImportDetailSchema = importFields
  .extend({
    columnTotals: columnTotalsSchema.nullable(),
    // The backend of the release before answers without these three.
    entryTotals: entryAmountsSchema.nullable().default(null),
    marks: z.array(markSchema).default([]),
    hasEntryImport: z.boolean().default(false),
    skipped: z.array(skippedEmployeeSchema),
    postedBy: userRefSchema.nullable(),
    postedAt: instantSchema.nullable(),
    cancelledBy: userRefSchema.nullable(),
    cancelledAt: instantSchema.nullable(),
    cancelReason: z.string().nullable(),
  })
  .transform(fillCounts) satisfies z.ZodType<IPayrollImportDetail>;

const payrollImportEntrySchema = z.object({
  id: z.string(),
  // The backend of the release before answers without this one, and without `amounts`.
  lineNo: z.number().nullable().default(null),
  entryNumber: z.string().nullable(),
  postingDate: z.iso.date(),
  status: z.enum(EJournalEntryStatus),
  employee: codedRefSchema.nullable(),
  description: z.string().nullable(),
  amounts: entryAmountsSchema.nullable().default(null),
  totalAmount: z.number().nullable(),
  payrollMasked: z.boolean(),
}) satisfies z.ZodType<IPayrollImportEntry>;

export const payrollImportEntryPageSchema = paginatedSchema(payrollImportEntrySchema);

const numberRangeSchema = z.object({
  first: z.string(),
  last: z.string(),
}) satisfies z.ZodType<IPayrollNumberRange>;

export const postedPayrollImportSchema = z
  .object({
    payrollImport: payrollImportSchema,
    entryNumbers: numberRangeSchema,
    // The backend of the release before, which posts all of them, answers without these three.
    postedCount: z.number().optional(),
    documentNumbers: numberRangeSchema.nullable().default(null),
    issues: z
      .array(z.unknown())
      .default([])
      .transform((items) => readKnown(items, journalIssueSchema)),
  })
  .transform(({ postedCount, ...posted }) => ({
    ...posted,
    postedCount: postedCount ?? posted.payrollImport.employeeCount,
  })) satisfies z.ZodType<IPostedPayrollImport>;

export const cancelledPayrollImportSchema = importFields
  // The backend of the release before answers without it.
  .extend({ cancelledCount: z.number().optional() })
  .transform(({ cancelledCount, ...payrollImport }) => ({
    ...fillCounts(payrollImport),
    cancelledCount: cancelledCount ?? payrollImport.employeeCount,
  })) satisfies z.ZodType<ICancelledPayrollImport>;

const errorCellSchema = z
  .union([z.string(), z.number(), z.boolean()])
  .nullable() satisfies z.ZodType<TPayrollErrorCell>;

export const payrollImportErrorRowsSchema = z.object({
  fileName: z.string(),
  rows: z.array(
    z.object({
      lineNo: z.number(),
      cells: z.record(z.enum(EPayrollImportColumn), errorCellSchema),
      reasons: z.array(skipReasonSchema),
    }),
  ),
}) satisfies z.ZodType<IPayrollImportErrorRows>;
