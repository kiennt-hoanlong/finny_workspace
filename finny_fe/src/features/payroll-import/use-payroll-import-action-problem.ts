import { EApiErrorCode, EJournalBlockerCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatJournalErrorCode, readLockedPeriod } from '@/features/journal';
import {
  formatRecordChange,
  getErrorTextKey,
  hasErrorCode,
  isApiError,
  isUndoneWrite,
} from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { formatSalaryMonth } from './format';
import { readPayrollImportEntryIssues, readPayrollImportRemoval } from './issues';

import type { IJournalIssue, IPayrollImport } from '@finny/shared';

/** What the three actions on a whole import are. */
export type TPayrollImportAction = 'post' | 'cancel' | 'delete';

/** Why an action on an import did not go through, told in its dialog, which stays open. */
export interface IPayrollImportActionProblem {
  text: string;
  /** The entries that keep the import from being cancelled, one by one (7a is all or nothing). */
  issues: IJournalIssue[];
}

/** 5c: someone else did it first, or did something that leaves nothing to do. */
const DONE_BY_OTHERS_CODES = [
  EApiErrorCode.PayrollImportStale,
  EApiErrorCode.PayrollImportNotDraft,
  EApiErrorCode.PayrollImportNotPosted,
  EApiErrorCode.PayrollImportNotFound,
];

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
 * The words for a refused "Ghi sổ lần nhập", "Hủy lần nhập" or "Xóa lần nhập" (routes 8.6 to 8.8):
 * those of the import (5c, 7b, 7c), then the ones the journal says for every write. `null` while
 * nothing was refused.
 */
export const usePayrollImportActionProblem = (
  action: TPayrollImportAction,
  error: Error | null,
  { salaryMonth }: Pick<IPayrollImport, 'salaryMonth'>,
): IPayrollImportActionProblem | null => {
  const { t } = useTranslation('payrollImport');
  const { t: tJournal } = useTranslation('journal');
  const { t: tCommon } = useTranslation('common');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  if (!error) return null;

  const month = formatSalaryMonth(salaryMonth);
  const issues = readPayrollImportEntryIssues(error);
  if (issues.length > 0) {
    const lockedPeriods = listLockedPeriods(issues);
    if (lockedPeriods.length > 0) {
      // Nothing to put right entry by entry: the period is what has to be reopened.
      const period = lockedPeriods.map(formatSalaryMonth).join(', ');
      return { text: t('action.cancel.periodLocked', { period, month }), issues: [] };
    }
    // An entry with several things wrong is one entry to open.
    const count = new Set(issues.map(({ entryId }) => entryId)).size;
    return { text: t('action.cancel.blocked', { count, total: formatVnNumber(count, 0) }), issues };
  }

  const describe = (): string => {
    const removal = readPayrollImportRemoval(error);
    if (removal) {
      const record = t('record', { month: formatSalaryMonth(removal.salaryMonth) });
      return formatRecordChange(tCommon, 'removed', record, removal.mentions);
    }
    if (hasErrorCode(error, ...DONE_BY_OTHERS_CODES)) return tCommon('error.doneBySomeoneElse');
    // Only posting is refused this way: a cancellation names the period entry by entry.
    const lockedPeriod = readLockedPeriod(error);
    if (lockedPeriod) {
      return t('action.post.periodLocked', { period: formatSalaryMonth(lockedPeriod) });
    }
    // 7b: it failed on the way, and all of it was undone.
    if (isUndoneWrite(error)) return t(`action.${action}.failed`);
    const journalText = isApiError(error)
      ? formatJournalErrorCode(tJournal, error.code, company)
      : null;
    return journalText ?? tCommon(getErrorTextKey(error));
  };
  return { text: describe(), issues };
};
