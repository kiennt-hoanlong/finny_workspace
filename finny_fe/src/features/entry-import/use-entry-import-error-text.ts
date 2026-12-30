import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatJournalErrorCode } from '@/features/journal';
import { formatRecordChange, getErrorTextKey, hasErrorCode, isApiError } from '@/lib';

/**
 * The words for whatever is done to a whole import and did not go through: what somebody else did to
 * it in the meantime (UC 4.17, 5c), then what the journal says of every write, then what the app does.
 */
export const useEntryImportErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('entryImport');
  const { t: tJournal } = useTranslation('journal');
  const { t: tCommon } = useTranslation('common');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  return (error) => {
    if (hasErrorCode(error, EApiErrorCode.EntryImportRemoved)) {
      const [fileName = '', ...mentions] = error.mentions;
      return formatRecordChange(tCommon, 'removed', t('record', { fileName }), mentions);
    }
    if (hasErrorCode(error, EApiErrorCode.EntryImportNotFound)) {
      return tCommon('error.doneBySomeoneElse');
    }
    const journalText = isApiError(error)
      ? formatJournalErrorCode(tJournal, error.code, company)
      : null;
    return journalText ?? tCommon(getErrorTextKey(error));
  };
};
