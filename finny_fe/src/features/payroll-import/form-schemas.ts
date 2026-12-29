import {
  PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH,
  PAYROLL_IMPORT_MAX_FILE_BYTES,
} from '@finny/shared';
import { z } from 'zod';

import { isCatchUpMonth, parseSalaryMonth } from './format';

import type { IAccountingCatchUpRange } from '@finny/shared';

/**
 * UC 4.16 2a: a file that is not Excel or is over 5 MB is not the template. What only reading it
 * tells (one sheet, the columns, 5.000 rows) is judged by the backend, which answers the same way.
 */
const XLSX_NAME = /\.xlsx$/i;

/** What a browser offers in the file dialog of "Tệp bảng lương". */
export const PAYROLL_FILE_ACCEPT =
  '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** The sentence under "Tháng lương" for a month the company does not catch up on (bước 3). */
export const MONTH_OUT_OF_RANGE_TEXT = 'payrollImport:dialog.month.outOfRange';

/**
 * The "Nhập bảng lương" dialog (design 4.16 bước 2): the salary month as typed, `mm/yyyy`, and the
 * file. Messages are i18n keys. The month is held against the months the company catches up on,
 * so that one out of them is told at the field before anything is sent (bước 3, UC 4.16 1b).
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
    file: z
      .instanceof(File)
      .nullable()
      .pipe(z.instanceof(File, { error: 'payrollImport:dialog.file.required' }))
      .refine(({ name, size }) => XLSX_NAME.test(name) && size <= PAYROLL_IMPORT_MAX_FILE_BYTES, {
        error: 'payrollImport:fileIssue.TEMPLATE_MISMATCH',
      }),
  });

type TImportPayrollSchema = ReturnType<typeof composeImportPayrollSchema>;

/** What the dialog holds: the month as typed, and no file until one is chosen. */
export type TImportPayrollValues = z.input<TImportPayrollSchema>;

/** What "Nhập" sends: the month as `YYYY-MM`, and the file. */
export type TImportPayrollInput = z.output<TImportPayrollSchema>;

/**
 * "Hủy lần nhập" (UC 4.16 7a, QT-82 g): the reason is asked for and kept on every entry it cancels.
 * Design 4.16 bước 7 has no box for it: added while the BA answers (L6, M-24).
 */
export const cancelPayrollImportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, { error: 'payrollImport:action.cancel.reason.required', abort: true })
    .max(PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH, {
      error: 'payrollImport:action.cancel.reason.tooLong',
    }),
});

export type TCancelPayrollImportValues = z.input<typeof cancelPayrollImportSchema>;
