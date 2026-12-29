import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ApiError, getErrorTextKey, getRecordActor, hasErrorCode } from '@/lib';

/**
 * The sentence of a failed write: one of the `employee` namespace when the backend names a rule of
 * UC 4.8, otherwise the common one (offline, timeout, no permission).
 */
export const useRefusalText = () => {
  const { t, i18n } = useTranslation('employee');
  const { t: tCommon } = useTranslation('common');
  return (error: unknown): string | null => {
    if (!error) return null;
    // MSG-CHUNG-10: deleted by someone else since the page was opened.
    if (hasErrorCode(error, EApiErrorCode.EmployeeRemoved)) {
      const actor = getRecordActor(error, tCommon);
      if (!actor) return tCommon('error.changedSinceRead');
      return t(actor.role ? 'error.EMPLOYEE_REMOVED' : 'error.EMPLOYEE_REMOVED_NO_ROLE', {
        ...actor,
      });
    }
    const key = error instanceof ApiError ? `error.${error.code}` : null;
    const mention = error instanceof ApiError ? error.mentions.join(', ') : '';
    return key && i18n.exists(`employee:${key}`)
      ? t(key, { mention })
      : tCommon(getErrorTextKey(error));
  };
};
