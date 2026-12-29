import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getRecordActor, hasErrorCode } from '@/lib';

/**
 * MSG-CHUNG-10: the department was deleted by someone else since the page was opened. `undefined`
 * for any other refusal.
 */
export const useDepartmentRemovedText = () => {
  const { t } = useTranslation('department');
  const { t: tCommon } = useTranslation('common');
  return (error: unknown): string | undefined => {
    if (!hasErrorCode(error, EApiErrorCode.DepartmentRemoved)) return undefined;
    const actor = getRecordActor(error, tCommon);
    if (!actor) return tCommon('error.changedSinceRead');
    return t(actor.role ? 'refusal.removed' : 'refusal.removedNoRole', { ...actor });
  };
};
