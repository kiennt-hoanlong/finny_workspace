import { EApiErrorCode, EJournalBlockerCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatJournalErrorCode, readLockedPeriod } from '@/features/journal';
import { getErrorTextKey, hasErrorCode, isApiError } from '@/lib';

import { formatSalaryMonth } from './format';
import { readPayrollImportEntryIssues } from './issues';

import type { IJournalIssue } from '@finny/shared';

/** What the three actions on a whole import are. */
export type TPayrollImportAction = 'post' | 'cancel' | 'delete';

/** Why an action on an import did not go through, told in its dialog, which stays open. */
export interface IPayrollImportActionProblem {
  text: string;
  /** The entries at fault, one by one: posting (5a) or cancelling (7a) is all or nothing. */
  issues: IJournalIssue[];
}

const SERVER_ERROR = 500;

/** Refusals that read the same whatever the action. */
const OWN_CODES = [
  EApiErrorCode.PayrollImportStale,
  EApiErrorCode.PayrollImportNotDraft,
  EApiErrorCode.PayrollImportNotPosted,
] as const;

/**
 * The locked periods, when they are all that keeps the entries of an import from being cancelled
 * (UC 4.16 7a); empty when anything else does too. An entry amended on its own may have moved to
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
 * The words for a refused "Ghi sổ", "Hủy lần nhập" or "Xóa lần nhập" (routes 8.6 to 8.8): those of
 * the import, then the ones the journal says for every write. A post that failed on the way is told
 * as UC 4.16 7b tells it: nothing was posted. `null` while nothing was refused.
 */
export const usePayrollImportActionProblem = (
  action: TPayrollImportAction,
  error: Error | null,
): IPayrollImportActionProblem | null => {
  const { t } = useTranslation('payrollImport');
  const { t: tJournal } = useTranslation('journal');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  if (!error) return null;

  const issues = readPayrollImportEntryIssues(error);
  const lockedPeriods = action === 'cancel' ? listLockedPeriods(issues) : [];
  if (lockedPeriods.length > 0) {
    // Nothing to put right entry by entry: the period is what has to be reopened.
    const period = lockedPeriods.map(formatSalaryMonth).join(', ');
    return { text: t('action.cancel.periodLocked', { period }), issues: [] };
  }
  if (issues.length > 0) {
    const key = action === 'cancel' ? 'action.cancel.blocked' : 'action.post.blocked';
    // An entry with several things wrong is one entry to open.
    const count = new Set(issues.map(({ entryId }) => entryId)).size;
    return { text: t(key, { count }), issues };
  }
  const ownCode = OWN_CODES.find((code) => hasErrorCode(error, code));
  if (ownCode) return { text: t(`action.error.${ownCode}`), issues };
  // Only posting is refused this way: a cancellation names the period entry by entry.
  const lockedPeriod = readLockedPeriod(error);
  if (lockedPeriod) {
    const period = formatSalaryMonth(lockedPeriod);
    return { text: t('action.post.periodLocked', { period }), issues };
  }
  const journalText = isApiError(error)
    ? formatJournalErrorCode(tJournal, error.code, company)
    : null;
  if (journalText) return { text: journalText, issues };
  if (action === 'post' && isApiError(error) && error.status >= SERVER_ERROR) {
    return { text: t('action.post.failed'), issues };
  }
  return { text: t(`common:${getErrorTextKey(error)}`), issues };
};
