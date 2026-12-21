import { EPayrollImportColumn, SALARY_MONTH_PATTERN } from '@finny/shared';

import { formatMonth } from '@/features/journal';
import { formatVnNumber } from '@mindra-ui';

import type { IAccountingCatchUpRange, IPayrollFileIssue, TJournalIssueParam } from '@finny/shared';

/** "09/2026" of the salary month `2026-09`: written as the books write the month of a period. */
export const formatSalaryMonth = (month: string): string => formatMonth(`${month}-01`);

const TYPED_MONTH = /^(\d{1,2})\/(\d{4})$/;

/** `2026-09` of "09/2026" or "9/2026" as typed. `null` for anything that is no month. */
export const parseSalaryMonth = (text: string): string | null => {
  const [, month = '', year = ''] = TYPED_MONTH.exec(text.trim()) ?? [];
  const iso = `${year}-${month.padStart(2, '0')}`;
  return SALARY_MONTH_PATTERN.test(iso) ? iso : null;
};

/** Whether `month` (`YYYY-MM`) is one the company catches up on. The range holds days. */
export const isCatchUpMonth = (month: string, { from, to }: IAccountingCatchUpRange): boolean =>
  month >= from.slice(0, 7) && month <= to.slice(0, 7);

/** The name "Tải mẫu tệp" saves the template of Bảng 4.16a under. */
export const PAYROLL_TEMPLATE_FILE_NAME = 'mau-bang-luong-nhap-bu.xlsx';

const toText = (param: TJournalIssueParam | undefined): string => {
  if (typeof param === 'number') return String(param);
  if (typeof param === 'string') return param;
  return Array.isArray(param) ? param.join(', ') : '';
};

/** An amount of the file as the books write it: `19.800.000`. */
const toAmount = (param: TJournalIssueParam | undefined): string =>
  typeof param === 'number' ? formatVnNumber(param, 0) : toText(param);

const isPayrollColumn = (name: string): name is EPayrollImportColumn =>
  Object.values<string>(EPayrollImportColumn).includes(name);

/**
 * The columns an issue of a payroll file is about: every one of its row at fault where the backend
 * lists them (2g), else the one it names. None for an issue of the whole file.
 */
export const listFaultyColumns = ({
  field,
  params = {},
}: IPayrollFileIssue): EPayrollImportColumn[] => {
  const listed = Array.isArray(params.columns) ? params.columns.filter(isPayrollColumn) : [];
  if (listed.length > 0) return listed;
  return field ? [field] : [];
};

/**
 * What the sentence of an issue of a payroll file quotes (UC 4.16, 2a to 2k): the row, and of
 * `params` whatever the code of the issue comes with. A sentence takes the ones it names.
 */
export const composeFileIssueParams = ({
  lineNo,
  params = {},
}: IPayrollFileIssue): Record<string, string> => ({
  line: toText(lineNo),
  employeeCode: toText(params.employeeCode),
  firstLine: toText(params.firstLineNo),
  salaryMonth: toText(params.salaryMonth),
  selectedMonth:
    typeof params.selectedMonth === 'string' ? formatSalaryMonth(params.selectedMonth) : '',
  netPay: toAmount(params.netPay),
  expected: toAmount(params.expected),
  accountCode: toText(params.accountCode),
  departmentCode: toText(params.departmentCode),
});
