import {
  EApiErrorCode,
  EPayrollFileIssueCode,
  EPayrollImportColumn,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  PAYROLL_IMPORT_MAX_ROWS,
  SALARY_MONTH_PATTERN,
} from '@finny/shared';

import { findWorkbookRefusal } from '@/features/stored-file';
import { hasErrorCode, isApiError } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { PAYROLL_FILE_MAX_MB } from './form-schemas';
import { formatSalaryMonth } from './format';
import { readPayrollFileIssue } from './issues';

import type {
  IPayrollFileIssue,
  IPayrollImportMark,
  IPayrollImportSkippedEmployee,
  IPayrollImportSkipReason,
  TJournalIssueParam,
} from '@finny/shared';
import type { TFunction } from 'i18next';

const toText = (param: TJournalIssueParam | undefined): string => {
  if (Array.isArray(param)) return param.join(', ');
  return param === undefined || param === null ? '' : String(param);
};

/** A number as the books write it: `19.800.000`. */
const toAmount = (param: TJournalIssueParam | undefined): string =>
  typeof param === 'number' ? formatVnNumber(param, 0) : toText(param);

/** `2025-08` as `08/2025`; what is no month stays as the file has it. */
const toMonth = (param: TJournalIssueParam | undefined): string => {
  const text = toText(param);
  return SALARY_MONTH_PATTERN.test(text) ? formatSalaryMonth(text) : text;
};

/** The sentence of what keeps a file from being taken in at all (UC 4.16, 2a). */
export const formatFileIssue = (
  t: TFunction<'payrollImport'>,
  { code, params = {} }: IPayrollFileIssue,
): string => {
  switch (code) {
    case EPayrollFileIssueCode.ColumnsMissing:
      return t('fileIssue.COLUMNS_MISSING', { columns: toText(params.columns) });
    case EPayrollFileIssueCode.ColumnRepeated:
      return t('fileIssue.COLUMN_REPEATED', { column: toText(params.column) });
    case EPayrollFileIssueCode.TooManyRows:
      return t('fileIssue.TOO_MANY_ROWS', {
        rowCount: toAmount(params.rowCount),
        max: toAmount(PAYROLL_IMPORT_MAX_ROWS),
      });
    default:
      return t(`fileIssue.${code}`);
  }
};

const PAYLOAD_TOO_LARGE = 413;

/** Why nothing of the file sent was taken in (2a); `null` for a refusal of anything else. */
export const formatFileRefusal = (
  t: TFunction<'payrollImport'>,
  error: Error,
  { name }: File,
): string | null => {
  if (hasErrorCode(error, EApiErrorCode.UploadFileTypeNotAllowed)) {
    return t('dialog.file.wrongType', { name });
  }
  if (hasErrorCode(error, EApiErrorCode.UploadFileInvalid)) return t('dialog.file.unreadable');
  const workbookRefusal = findWorkbookRefusal(error);
  if (workbookRefusal) return t(`common:workbook.${workbookRefusal}`);
  // A proxy in between may refuse it first, in words of its own.
  if (
    hasErrorCode(error, EApiErrorCode.UploadFileTooLarge) ||
    isApiError(error, PAYLOAD_TOO_LARGE)
  ) {
    return t('dialog.file.tooLarge', { name, size: PAYROLL_FILE_MAX_MB });
  }
  const issue = readPayrollFileIssue(error);
  return issue && formatFileIssue(t, issue);
};

/**
 * The other rows of an employee code that is on several (2c). The backend names the first ten: a
 * code on more rows goes by how many there are.
 */
const listOtherRows = ({ lineNos, rowCount }: Record<string, TJournalIssueParam>): string => {
  const named = Array.isArray(lineNos) ? lineNos.length : 0;
  const more = typeof rowCount === 'number' && rowCount - 1 > named ? ', …' : '';
  return `${toText(lineNos)}${more}`;
};

/** What a sentence about a row left out names, beside the row itself. */
export interface ISkipContext {
  company: string;
  /** Of the import, `YYYY-MM`. */
  salaryMonth: string;
}

type TFileRow = Pick<IPayrollImportSkippedEmployee, 'lineNo' | 'employeeCode'>;

/**
 * The sentence of one thing a row was left out for (UC 4.16, 2b to 2g, 2i). A column goes by its header
 * in the template, which is in Vietnamese whatever language the screen is in, so that it can be
 * found in the file.
 */
export const formatSkipReason = (
  t: TFunction<'payrollImport'>,
  { lineNo, employeeCode }: TFileRow,
  { code, field, params = {} }: IPayrollImportSkipReason,
  { company, salaryMonth }: ISkipContext,
): string => {
  const line = String(lineNo);
  const column = field ? t(`fileColumn.${field}`) : '';

  switch (code) {
    case EPayrollImportSkipReason.EmployeeNotFound:
      // An import made before v0.4.0 says this of an empty cell too.
      return employeeCode
        ? t('skipReason.EMPLOYEE_NOT_FOUND', { line, employeeCode, company })
        : t('skipReason.EMPLOYEE_CODE_MISSING', { line });
    case EPayrollImportSkipReason.EmployeeDuplicate: {
      const others = listOtherRows(params);
      return typeof params.rowCount === 'number' && params.rowCount > 2
        ? t('skipReason.EMPLOYEE_DUPLICATE_ROWS', {
            line,
            employeeCode,
            others,
            rowCount: toAmount(params.rowCount),
          })
        : t('skipReason.EMPLOYEE_DUPLICATE', { line, employeeCode, others });
    }
    case EPayrollImportSkipReason.EmployeeResigned:
    case EPayrollImportSkipReason.EmployeeAlreadyPaid:
    case EPayrollImportSkipReason.EntryReversed:
      return t(`skipReason.${code}`, { line, employeeCode, month: formatSalaryMonth(salaryMonth) });
    case EPayrollImportSkipReason.MonthInvalid:
      return t('skipReason.MONTH_INVALID', { line, salaryMonth: toText(params.salaryMonth) });
    case EPayrollImportSkipReason.MonthMismatch:
      return t('skipReason.MONTH_MISMATCH', {
        line,
        salaryMonth: toMonth(params.salaryMonth),
        selectedMonth: toMonth(params.selectedMonth ?? salaryMonth),
      });
    case EPayrollImportSkipReason.AmountInvalid:
      return field === EPayrollImportColumn.Salary
        ? t('skipReason.SALARY_INVALID', { line, column })
        : t('skipReason.AMOUNT_INVALID', { line, column });
    case EPayrollImportSkipReason.AmountTooLong:
      return t('skipReason.AMOUNT_TOO_LONG', {
        line,
        column,
        digitCount: toText(params.digitCount),
        maxDigits: toText(params.maxDigits),
      });
    case EPayrollImportSkipReason.NetPayMismatch:
      // Who may not see what each person is paid is not sent the two amounts (1a).
      return params.expected === undefined
        ? t('skipReason.NET_PAY_MISMATCH_MASKED', { line })
        : t('skipReason.NET_PAY_MISMATCH', {
            line,
            netPay: toAmount(params.netPay),
            expected: toAmount(params.expected),
          });
    case EPayrollImportSkipReason.ExpenseAccountInvalid:
      return t('skipReason.EXPENSE_ACCOUNT_INVALID', {
        line,
        accountCode: toText(params.accountCode),
      });
    default:
      return t(`skipReason.${code}`, { line });
  }
};

/** The sentence of a row whose draft is to be completed before it is posted (2j, 2k). */
export const formatImportMark = (
  t: TFunction<'payrollImport'>,
  { lineNo, code, params }: Pick<IPayrollImportMark, 'lineNo' | 'code' | 'params'>,
): string => {
  const line = String(lineNo);
  // Who may not see what each person is paid is not sent the department the file gives them.
  if (code === EPayrollImportMarkCode.DepartmentInvalid && params.departmentCode === undefined) {
    return t('mark.DEPARTMENT_INVALID_MASKED', { line });
  }
  return t(`mark.${code}`, {
    line,
    accountCode: toText(params.accountCode),
    departmentCode: toText(params.departmentCode),
  });
};
