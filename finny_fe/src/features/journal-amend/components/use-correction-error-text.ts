import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatEntryChange, formatJournalErrorCode } from '@/features/journal';
import { getErrorTextKey, hasErrorCode, isApiError, isFailedMidway, isSaveLost } from '@/lib';

import type { TCorrection } from './correction-blocker-text';

/**
 * UC 4.5 5a: the correction stopped half-way, or never had the books to itself. When it is the log
 * that could not be written, FIN-21 says so (E1).
 */
const isUndone = (error: Error): boolean => {
  if (hasErrorCode(error, EApiErrorCode.AuditLogWriteFailed)) return false;
  return isFailedMidway(error) || hasErrorCode(error, EApiErrorCode.LedgerBusy);
};

/**
 * The sentence of a failure that names no field: the entry changed meanwhile (UC 4.5 4b), one the
 * journal says for every write, or the common one of its status. `correction`: the write that
 * failed, for the sentences of a write that changed nothing (MSG-CHUNG-34, 36).
 */
export const useCorrectionErrorText = (correction?: TCorrection) => {
  const { t } = useTranslation('journal');
  const { t: tAmend } = useTranslation('journalAmend');
  const { t: tCommon } = useTranslation('common');
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  return (error: Error | null): string | null => {
    if (!error) return null;
    if (correction && isSaveLost(error)) return tCommon('error.notSaved');
    if (correction && isUndone(error)) return tAmend(`undone.${correction}`);
    const code = isApiError(error) ? error.code : null;
    return (
      formatEntryChange(t, tCommon, error) ??
      formatJournalErrorCode(t, code, companyName) ??
      tCommon(getErrorTextKey(error))
    );
  };
};
