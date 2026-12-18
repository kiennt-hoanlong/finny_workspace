import { EApiErrorCode, EPayrollFileIssueCode, EPayrollImportColumn } from '@finny/shared';
import { z } from 'zod';

import { journalIssueSchema } from '@/features/journal';
import { hasErrorCode } from '@/lib';

import type { IAccountingCatchUpRange, IJournalIssue, IPayrollFileIssue } from '@finny/shared';

/** One thing wrong with a payroll file, in `details` of `PAYROLL_IMPORT_FILE_INVALID`. */
export const payrollFileIssueSchema = z.object({
  code: z.enum(EPayrollFileIssueCode),
  lineNo: z.number().optional(),
  field: z.enum(EPayrollImportColumn).optional(),
  params: journalIssueSchema.shape.params,
}) satisfies z.ZodType<IPayrollFileIssue>;

/** The entries of `details` that `schema` knows. One from a newer backend is left out. */
const readDetails = <TIssue>(details: unknown[], schema: z.ZodType<TIssue>): TIssue[] =>
  details.flatMap((detail) => {
    const parsed = schema.safeParse(detail);
    return parsed.success ? [parsed.data] : [];
  });

/**
 * Everything wrong with a payroll file that was refused (UC 4.16, 2a to 2k), all at once, in the
 * order the backend lists it. An issue without `lineNo` is of the whole file. Empty for any other
 * failure.
 */
export const readPayrollFileIssues = (error: unknown): IPayrollFileIssue[] =>
  hasErrorCode(error, EApiErrorCode.PayrollImportFileInvalid)
    ? readDetails(error.details, payrollFileIssueSchema)
    : [];

/**
 * What keeps an import from being posted or cancelled as a whole, entry by entry: `entryId` opens
 * the entry, `params.employeeCode` (posting) or `params.entryNumber` (cancelling) names it. Empty
 * for any other failure.
 */
export const readPayrollImportEntryIssues = (error: unknown): IJournalIssue[] => {
  const isListed = hasErrorCode(
    error,
    EApiErrorCode.PayrollImportPostBlocked,
    EApiErrorCode.PayrollImportCancelBlocked,
  );
  return isListed ? readDetails(error.details, journalIssueSchema) : [];
};

/**
 * The import that holds the month already (`PAYROLL_IMPORT_MONTH_TAKEN`), for the link to it.
 * `null` for any other failure.
 */
export const readMonthTakenImportId = (error: unknown): string | null =>
  hasErrorCode(error, EApiErrorCode.PayrollImportMonthTaken) ? (error.mentions[0] ?? null) : null;

const catchUpRangeSchema = z.tuple([z.iso.date(), z.iso.date()]);

/**
 * The range a month was refused for being out of (`PAYROLL_IMPORT_MONTH_OUT_OF_RANGE`). `null`
 * for any other failure, and for a company that has no month to catch up on.
 */
export const readCatchUpRange = (error: unknown): IAccountingCatchUpRange | null => {
  if (!hasErrorCode(error, EApiErrorCode.PayrollImportMonthOutOfRange)) return null;
  const parsed = catchUpRangeSchema.safeParse(error.mentions);
  if (!parsed.success) return null;
  const [from, to] = parsed.data;
  return { from, to };
};

/** The locked period a file was refused for (`PERIOD_LOCKED`), `YYYY-MM`; `null` otherwise. */
export const readLockedPeriod = (error: unknown): string | null =>
  hasErrorCode(error, EApiErrorCode.PeriodLocked) ? (error.mentions[0] ?? null) : null;
