import { EJournalBlockerCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { readLockedPeriod } from '@/features/journal';
import { isUndoneWrite } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { formatSalaryMonth } from './format';
import { readPayrollImportEntryIssues } from './issues';
import { usePayrollImportErrorText } from './use-payroll-import-error-text';

import type { IJournalIssue, IPayrollImport } from '@finny/shared';

/** What the three actions on a whole import are. */
export type TPayrollImportAction = 'post' | 'cancel' | 'delete';

/** The two that take an import back, which its row of the list offers too. */
export type TPayrollImportUndo = Exclude<TPayrollImportAction, 'post'>;

/** Why an action on an import did not go through, told in its dialog, which stays open. */
export interface IPayrollImportActionProblem {
  text: string;
  /** The entries that keep the import from being cancelled, one by one: 7a is all or nothing. */
  issues: IJournalIssue[];
}

/**
 * The locked periods, when they are all that keeps the entries of an import from being cancelled
 * (UC 4.16 7c); empty when anything else does too. An entry amended on its own may have moved to
 * another period than that of its import.
 */
const listLockedPeriods = (issues: IJournalIssue[]): string[] => {
  const periods = issues.map(({ code, params }) =>
    code === EJournalBlockerCode.PeriodLocked && typeof params?.period === 'string'
      ? params.period
      : null,
  );
  return periods.every((period) => period !== null) ? [...new Set(periods)].sort() : [];
};

/**
 * The words for a refused "Ghi sổ lần nhập", "Hủy lần nhập" or "Xóa lần nhập" (routes 8.6 to 8.8).
 * `null` while nothing was refused.
 */
export const usePayrollImportActionProblem = (
  action: TPayrollImportAction,
  error: Error | null,
  { salaryMonth }: Pick<IPayrollImport, 'salaryMonth'>,
): IPayrollImportActionProblem | null => {
  const { t } = useTranslation('payrollImport');
  const describe = usePayrollImportErrorText();
  if (!error) return null;

  const issues = readPayrollImportEntryIssues(error);
  if (issues.length > 0) {
    const lockedPeriods = listLockedPeriods(issues);
    if (lockedPeriods.length > 0) {
      // Nothing to put right entry by entry: the period is what has to be reopened.
      const period = lockedPeriods.map(formatSalaryMonth).join(', ');
      const month = formatSalaryMonth(salaryMonth);
      return { text: t('action.cancel.periodLocked', { period, month }), issues: [] };
    }
    // An entry with several things wrong is one entry to open.
    const count = new Set(issues.map(({ entryId }) => entryId)).size;
    return { text: t('action.cancel.blocked', { count, total: formatVnNumber(count, 0) }), issues };
  }
  // Only posting is refused this way: a cancellation names the period entry by entry.
  const lockedPeriod = readLockedPeriod(error);
  if (lockedPeriod) {
    const period = formatSalaryMonth(lockedPeriod);
    return { text: t('action.post.periodLocked', { period }), issues };
  }
  // 7b: it failed on the way, and all of it was undone.
  if (isUndoneWrite(error)) return { text: t(`action.${action}.failed`), issues };
  return { text: describe(error), issues };
};
