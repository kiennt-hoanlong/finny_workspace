import {
  EJournalEntryStatus,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
  SALARY_MONTH_PATTERN,
} from '@finny/shared';
import { z } from 'zod';

import { codedRefSchema, paginatedSchema, userRefSchema } from '@/lib';

import type {
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportSkippedEmployee,
  IPostedPayrollImport,
  TPayrollColumnTotals,
} from '@finny/shared';

const instantSchema = z.iso.datetime();

/** One import, as the list, the upload and the cancellation answer it. */
export const payrollImportSchema = z.object({
  id: z.string(),
  salaryMonth: z.string().regex(SALARY_MONTH_PATTERN),
  fileName: z.string(),
  createdBy: userRefSchema,
  createdAt: instantSchema,
  employeeCount: z.number(),
  skippedCount: z.number(),
  status: z.enum(EPayrollImportStatus),
  totalAmount: z.number().nullable(),
  payrollMasked: z.boolean(),
  version: z.number(),
}) satisfies z.ZodType<IPayrollImport>;

export const payrollImportPageSchema = paginatedSchema(payrollImportSchema);

/** Every amount column has its total: a column left out is an answer off the contract. */
const columnTotalsSchema = z.record(
  z.enum(PAYROLL_IMPORT_AMOUNT_COLUMNS),
  z.number(),
) satisfies z.ZodType<TPayrollColumnTotals>;

const skippedEmployeeSchema = z.object({
  lineNo: z.number(),
  employeeCode: z.string(),
  jobTitle: z.string().nullable(),
  reason: z.enum(EPayrollImportSkipReason),
}) satisfies z.ZodType<IPayrollImportSkippedEmployee>;

export const payrollImportDetailSchema = payrollImportSchema.extend({
  columnTotals: columnTotalsSchema.nullable(),
  skipped: z.array(skippedEmployeeSchema),
  postedBy: userRefSchema.nullable(),
  postedAt: instantSchema.nullable(),
  cancelledBy: userRefSchema.nullable(),
  cancelledAt: instantSchema.nullable(),
  cancelReason: z.string().nullable(),
}) satisfies z.ZodType<IPayrollImportDetail>;

const payrollImportEntrySchema = z.object({
  id: z.string(),
  entryNumber: z.string().nullable(),
  postingDate: z.iso.date(),
  status: z.enum(EJournalEntryStatus),
  employee: codedRefSchema.nullable(),
  description: z.string().nullable(),
  totalAmount: z.number().nullable(),
  payrollMasked: z.boolean(),
}) satisfies z.ZodType<IPayrollImportEntry>;

export const payrollImportEntryPageSchema = paginatedSchema(payrollImportEntrySchema);

export const postedPayrollImportSchema = z.object({
  payrollImport: payrollImportSchema,
  entryNumbers: z.object({ first: z.string(), last: z.string() }),
}) satisfies z.ZodType<IPostedPayrollImport>;
