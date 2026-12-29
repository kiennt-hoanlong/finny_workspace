import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { getErrorTextWithCode, hasErrorCode, isUndoneWrite } from '@/lib';

/** Refusals of the export whose sentence the journal feature keeps for every flow. */
const SHARED_ERRORS = [EApiErrorCode.MisaExportStale, EApiErrorCode.LedgerBusy] as const;

/** Why "Xuất" made nothing, when no field of the dialog tells it (UC 4.7 bước 11). */
export const useMisaExportErrorText = () => {
  const { t } = useTranslation('journalBook');
  const { t: tJournal } = useTranslation('journal');
  const { t: tCommon } = useTranslation('common');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  return (error: unknown): string => {
    const shared = SHARED_ERRORS.find((each) => hasErrorCode(error, each));
    if (shared) return tJournal(`errors.${shared}`);
    if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
      return tCommon('company.inactiveNotice', { company });
    }
    // The export writes many records, or none.
    if (isUndoneWrite(error)) return t('misa.failed');
    const { key, code } = getErrorTextWithCode(error);
    return tCommon(key, { code });
  };
};
