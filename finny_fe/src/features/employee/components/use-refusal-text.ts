import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  ApiError,
  findStaleRecordText,
  getErrorTextKey,
  getRecordActor,
  hasErrorCode,
  isSaveLost,
} from '@/lib';

/**
 * The sentence of a failed write: one of the `employee` namespace when the backend names a rule of
 * UC 4.8, otherwise the common one (offline, timeout, no permission). `isForm`: "Lưu" of a form,
 * which says of a lost connection that nothing was saved (MSG-CHUNG-34).
 */
export const useRefusalText = ({ isForm = false }: { isForm?: boolean } = {}) => {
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
    // MSG-CHUNG-02, 03: changed since the page was opened.
    const staleText = findStaleRecordText(error, tCommon);
    if (staleText) return staleText;
    if (hasErrorCode(error, EApiErrorCode.EmployeeStateChanged)) {
      return tCommon('error.doneBySomeoneElse');
    }
    const key = error instanceof ApiError ? `error.${error.code}` : null;
    const mention = error instanceof ApiError ? error.mentions.join(', ') : '';
    if (key && i18n.exists(`employee:${key}`)) return t(key, { mention });
    return tCommon(isForm && isSaveLost(error) ? 'error.notSaved' : getErrorTextKey(error));
  };
};
