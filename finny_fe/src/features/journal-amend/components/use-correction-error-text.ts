import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatJournalErrorCode } from '@/features/journal';
import { ApiError, getErrorTextKey } from '@/lib';

/**
 * The sentence of a failed correction that names no field: the ones the journal says for every
 * write (`LEDGER_BUSY`, `JOURNAL_ENTRY_STALE`, …), or the common one of its status.
 */
export const useCorrectionErrorText = () => {
  const { t } = useTranslation('journal');
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  return (error: Error | null): string | null => {
    if (!error) return null;
    const code = error instanceof ApiError ? error.code : null;
    return (
      formatJournalErrorCode(t, code, companyName) ?? t(getErrorTextKey(error), { ns: 'common' })
    );
  };
};
