import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatJournalErrorCode } from '@/features/journal';
import { formatRecordChange, getErrorTextKey, hasErrorCode, isApiError } from '@/lib';

import { formatSalaryMonth } from './format';
import { readPayrollImportRemoval } from './issues';

/** 5c: someone else did it first, or did something that leaves nothing to do. */
const DONE_BY_OTHERS_CODES = [
  EApiErrorCode.PayrollImportStale,
  EApiErrorCode.PayrollImportNotDraft,
  EApiErrorCode.PayrollImportNotPosted,
  EApiErrorCode.PayrollImportNotFound,
];

/**
 * The words for whatever is done to an import and did not go through: what someone else did to it
 * in the meantime (UC 4.16, 5c), then what the journal says of every write, then what the app does.
 */
export const usePayrollImportErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('payrollImport');
  const { t: tJournal } = useTranslation('journal');
  const { t: tCommon } = useTranslation('common');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  return (error) => {
    const removal = readPayrollImportRemoval(error);
    if (removal) {
      const record = t('record', { month: formatSalaryMonth(removal.salaryMonth) });
      return formatRecordChange(tCommon, 'removed', record, removal.mentions);
    }
    if (hasErrorCode(error, ...DONE_BY_OTHERS_CODES)) return tCommon('error.doneBySomeoneElse');
    const journalText = isApiError(error)
      ? formatJournalErrorCode(tJournal, error.code, company)
      : null;
    return journalText ?? tCommon(getErrorTextKey(error));
  };
};
