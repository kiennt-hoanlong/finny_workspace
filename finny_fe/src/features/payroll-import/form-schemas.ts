import {
  EPayrollImportAccount,
  PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH,
  PAYROLL_IMPORT_MAX_FILE_BYTES,
} from '@finny/shared';
import { z } from 'zod';

import { isCatchUpMonth, parseSalaryMonth } from './format';

import type { IAccountingCatchUpRange } from '@finny/shared';

const XLSX_NAME = /\.xlsx$/i;

/** As a sentence quotes it: "lớn hơn 5 MB". */
export const PAYROLL_FILE_MAX_MB = PAYROLL_IMPORT_MAX_FILE_BYTES / (1024 * 1024);

/** The sentence under "Tháng lương" for a month the company does not catch up on (1b). */
export const MONTH_OUT_OF_RANGE_TEXT = 'payrollImport:dialog.month.outOfRange';

/**
 * UC 4.16 2a: what the name and the size of a file tell. What only reading it tells (whether it is
 * Excel, one sheet, the columns, 5.000 rows) is judged by the backend.
 */
const fileSchema = z
  .instanceof(File)
  .nullable()
  .pipe(z.instanceof(File, { error: 'payrollImport:dialog.file.required' }))
  .refine(({ name }) => XLSX_NAME.test(name), {
    error: 'payrollImport:dialog.file.wrongType',
    abort: true,
  })
  .refine(({ size }) => size <= PAYROLL_IMPORT_MAX_FILE_BYTES, {
    error: 'payrollImport:dialog.file.tooLarge',
  });

/** "Tám ô tài khoản": each holds the id of an account, `null` while it is empty. */
const accountsSchema = z.record(
  z.enum(EPayrollImportAccount),
  z
    .string()
    .nullable()
    .pipe(z.string({ error: 'payrollImport:dialog.account.required' })),
);

/**
 * The "Nhập bảng lương" dialog (design 4.16 bước 2): the salary month as typed, `mm/yyyy`, the file
 * and the eight accounts. Messages are i18n keys. The month is held against the months the company
 * catches up on, so that one out of them is told at the field before anything is sent (1b).
 */
export const composeImportPayrollSchema = (catchUp: IAccountingCatchUpRange) =>
  z.object({
    month: z
      .string()
      .trim()
      .min(1, { error: 'payrollImport:dialog.month.required', abort: true })
      .transform((text, context) => {
        const month = parseSalaryMonth(text);
        if (month !== null && isCatchUpMonth(month, catchUp)) return month;
        context.addIssue({
          code: 'custom',
          message: month === null ? 'payrollImport:dialog.month.invalid' : MONTH_OUT_OF_RANGE_TEXT,
        });
        return z.NEVER;
      }),
    file: fileSchema,
    accounts: accountsSchema,
  });

type TImportPayrollSchema = ReturnType<typeof composeImportPayrollSchema>;

/** What the dialog holds: the month as typed, and no file until one is chosen. */
export type TImportPayrollValues = z.input<TImportPayrollSchema>;

/** What "Nhập" sends: the month as `YYYY-MM`, the file and the accounts. */
export type TImportPayrollInput = z.output<TImportPayrollSchema>;

/**
 * "Hủy lần nhập" (UC 4.16 7a, QT-82 g): the reason is asked for and kept on every entry it cancels.
 */
export const cancelPayrollImportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, { error: 'payrollImport:action.cancel.reason.required', abort: true })
    .max(PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH, { error: 'common:input.tooLong' }),
});

export type TCancelPayrollImportValues = z.input<typeof cancelPayrollImportSchema>;
