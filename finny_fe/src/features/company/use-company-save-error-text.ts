import { useTranslation } from 'react-i18next';

import { findStaleRecordText } from '@/lib';

import { getCompanySaveErrorKey } from './format';

/**
 * What a company dialog says above its fields: who changed the company since it was read
 * (MSG-CHUNG-02, 03), or the sentence of `getCompanySaveErrorKey`.
 */
export const useCompanySaveErrorText = () => {
  const { t } = useTranslation(['company', 'common']);
  const { t: tCommon } = useTranslation('common');
  return (error: unknown): string | undefined => {
    const key = getCompanySaveErrorKey(error);
    return findStaleRecordText(error, tCommon) ?? (key && t(key));
  };
};
