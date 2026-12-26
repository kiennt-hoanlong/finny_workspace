import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';

import { readRefusalCode } from './format';

/**
 * The sentence of a refused step: one of the `payrollRequest` namespace when the backend names a
 * rule of sending or withdrawing (Đ2e, Đ3a, D3c), otherwise the common one. `company` is the
 * company of the record, which MSG-CHUNG-08 names.
 */
export const usePayrollRefusalText = (company: string) => {
  const { t, i18n } = useTranslation('payrollRequest');
  const { t: tCommon } = useTranslation('common');
  return (error: unknown): string | null => {
    if (!error) return null;
    const code = readRefusalCode(error);
    return code && i18n.exists(`payrollRequest:error.${code}`)
      ? t(`error.${code}`, { company })
      : tCommon(getErrorTextKey(error));
  };
};
