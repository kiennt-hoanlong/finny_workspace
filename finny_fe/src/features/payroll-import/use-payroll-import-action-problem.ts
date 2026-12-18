import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { getErrorTextKey, hasErrorCode, isApiError } from '@/lib';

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
 * The words for a refused "Ghi sổ", "Hủy lần nhập" or "Xóa lần nhập" (routes 8.6 to 8.8). A post
 * that failed on the way is told as UC 4.16 7b tells it: nothing was posted. `null` while nothing
 * was refused.
 */
export const usePayrollImportActionProblem = (
  action: TPayrollImportAction,
  error: Error | null,
): IPayrollImportActionProblem | null => {
  const { t } = useTranslation('payrollImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  if (!error) return null;

  const issues = readPayrollImportEntryIssues(error);
  if (issues.length > 0) {
    const key = action === 'cancel' ? 'action.cancel.blocked' : 'action.post.blocked';
    return { text: t(key, { count: issues.length }), issues };
  }
  const ownCode = OWN_CODES.find((code) => hasErrorCode(error, code));
  if (ownCode) return { text: t(`action.error.${ownCode}`), issues };
  if (hasErrorCode(error, EApiErrorCode.LedgerBusy)) {
    return { text: t('journal:errors.LEDGER_BUSY'), issues };
  }
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
    return { text: t('journal:errors.COMPANY_INACTIVE', { company }), issues };
  }
  if (action === 'post' && isApiError(error) && error.status >= SERVER_ERROR) {
    return { text: t('action.post.failed'), issues };
  }
  return { text: t(`common:${getErrorTextKey(error)}`), issues };
};
