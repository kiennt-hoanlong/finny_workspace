import {
  EApiErrorCode,
  EPayrollFileIssueCode,
  PAYROLL_IMPORT_ACCOUNTS,
  SALARY_MONTH_PATTERN,
} from '@finny/shared';
import { z } from 'zod';

import { journalIssueSchema } from '@/features/journal';
import { getFieldErrors, hasErrorCode } from '@/lib';

import type {
  EPayrollImportAccount,
  IAccountingCatchUpRange,
  IApiFieldError,
  IJournalIssue,
  IPayrollFileIssue,
} from '@finny/shared';

/** What is wrong with a payroll file, in `details` of `PAYROLL_IMPORT_FILE_INVALID`. */
const payrollFileIssueSchema = z.object({
  code: z.enum(EPayrollFileIssueCode),
  params: journalIssueSchema.shape.params,
}) satisfies z.ZodType<IPayrollFileIssue>;

/** The items `schema` knows. One from a newer backend is left out. */
export const readKnown = <TItem>(items: unknown[], schema: z.ZodType<TItem>): TItem[] =>
  items.flatMap((item) => {
    const parsed = schema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });

/**
 * Why nothing of a payroll file was taken in (UC 4.16, 2a): the first thing found. `null` for any
 * other failure.
 */
export const readPayrollFileIssue = (error: unknown): IPayrollFileIssue | null => {
  if (!hasErrorCode(error, EApiErrorCode.PayrollImportFileInvalid)) return null;
  return readKnown(error.details, payrollFileIssueSchema)[0] ?? null;
};

/**
 * What keeps the drafts of an import from being posted, or its entries from being cancelled:
 * `entryId` opens the entry, `params.employeeCode` (posting) or `params.entryNumber` (cancelling)
 * names it. Empty for any other failure.
 */
export const readPayrollImportEntryIssues = (error: unknown): IJournalIssue[] => {
  const isListed = hasErrorCode(
    error,
    EApiErrorCode.PayrollImportPostBlocked,
    EApiErrorCode.PayrollImportCancelBlocked,
  );
  return isListed ? readKnown(error.details, journalIssueSchema) : [];
};

export interface IPayrollAccountError extends IApiFieldError {
  field: EPayrollImportAccount;
}

/** The boxes of "Tám ô tài khoản" that were refused, in their order. */
export const readPayrollAccountErrors = (error: unknown): IPayrollAccountError[] => {
  const refused = getFieldErrors(error);
  return PAYROLL_IMPORT_ACCOUNTS.flatMap((field) => {
    const found = refused.find((fieldError) => fieldError.field === field);
    return found ? [{ ...found, field }] : [];
  });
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

export interface IPayrollImportRemoval {
  /** `YYYY-MM`. */
  salaryMonth: string;
  /** Who deleted the import, their role or '', and when. */
  mentions: string[];
}

/** 5c: the import was deleted since it was read (`PAYROLL_IMPORT_REMOVED`), and by whom. */
export const readPayrollImportRemoval = (error: unknown): IPayrollImportRemoval | null => {
  if (!hasErrorCode(error, EApiErrorCode.PayrollImportRemoved)) return null;
  const [salaryMonth = '', ...mentions] = error.mentions;
  return SALARY_MONTH_PATTERN.test(salaryMonth) ? { salaryMonth, mentions } : null;
};
