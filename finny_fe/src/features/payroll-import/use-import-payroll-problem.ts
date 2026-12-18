import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatPeriodMonth } from '@/features/journal-book';
import { getErrorTextKey, hasErrorCode } from '@/lib';

import { composeFileIssueParams, formatSalaryMonth } from './format';
import {
  readCatchUpRange,
  readLockedPeriod,
  readMonthTakenImportId,
  readPayrollFileIssues,
} from './issues';

import type { IAccountingCatchUpRange, IPayrollFileIssue } from '@finny/shared';

/** Why "Nhập" was refused, placed at the field the refusal is about. */
export interface IImportPayrollProblem {
  /** `null`: about neither field, told above them. */
  field: 'month' | 'file' | null;
  text: string;
  /** The import that holds the month already (UC 4.16 2i), to open. */
  takenImportId: string | null;
  /** Everything wrong with the file (2a to 2k), one sentence each. */
  issues: IPayrollFileIssue[];
}

interface IRefusedImport {
  error: Error | null;
  /** The month that was sent, `YYYY-MM`. */
  salaryMonth: string | undefined;
  /** The months the company catches up on, as the page read them. */
  catchUp: IAccountingCatchUpRange;
}

const NOTHING_ELSE = { takenImportId: null, issues: [] };

/**
 * The words for a refused "Nhập" (route 8.3). What the month is refused for goes under "Tháng
 * lương", what the file is refused for under "Tệp bảng lương", the rest above both.
 */
export const useImportPayrollProblem = ({
  error,
  salaryMonth = '',
  catchUp,
}: IRefusedImport): IImportPayrollProblem | null => {
  const { t } = useTranslation(['payrollImport', 'journal', 'common']);
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  if (!error) return null;

  const month = salaryMonth ? formatSalaryMonth(salaryMonth) : '';
  if (hasErrorCode(error, EApiErrorCode.PayrollImportFileInvalid)) {
    const issues = readPayrollFileIssues(error);
    const [only] = issues;
    // One thing wrong with the file as a whole, as a file that is not the template: its sentence.
    if (only && issues.length === 1 && only.lineNo === undefined) {
      const text = t(`payrollImport:fileIssue.${only.code}`, composeFileIssueParams(only));
      return { ...NOTHING_ELSE, field: 'file', text };
    }
    const text = t('payrollImport:dialog.file.refused', { count: issues.length });
    return { field: 'file', text, takenImportId: null, issues };
  }
  if (hasErrorCode(error, EApiErrorCode.PayrollImportMonthTaken)) {
    const text = t('payrollImport:dialog.month.taken', { month, company });
    return { field: 'month', text, takenImportId: readMonthTakenImportId(error), issues: [] };
  }
  if (hasErrorCode(error, EApiErrorCode.PayrollImportMonthOutOfRange)) {
    const { from, to } = readCatchUpRange(error) ?? catchUp;
    const range = { from: formatPeriodMonth(from), to: formatPeriodMonth(to) };
    const text = t('payrollImport:dialog.month.outOfRange', { month, ...range });
    return { ...NOTHING_ELSE, field: 'month', text };
  }
  if (hasErrorCode(error, EApiErrorCode.PeriodLocked)) {
    const period = formatSalaryMonth(readLockedPeriod(error) ?? salaryMonth);
    const text = t('payrollImport:dialog.month.periodLocked', { period });
    return { ...NOTHING_ELSE, field: 'month', text };
  }
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
    const text = t('journal:errors.COMPANY_INACTIVE', { company });
    return { ...NOTHING_ELSE, field: null, text };
  }
  if (hasErrorCode(error, EApiErrorCode.LedgerBusy)) {
    return { ...NOTHING_ELSE, field: null, text: t('journal:errors.LEDGER_BUSY') };
  }
  return { ...NOTHING_ELSE, field: null, text: t(`common:${getErrorTextKey(error)}`) };
};
