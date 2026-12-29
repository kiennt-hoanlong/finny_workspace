import { useTranslation } from 'react-i18next';

import { getErrorTextKey, isSaveLost } from '@/lib';

import { readRefusalCode } from './format';

/**
 * The sentence of a refused step: one of the `payrollRequest` namespace when the backend names a
 * rule of sending or withdrawing (Đ2e, Đ3a, D3c), otherwise the common one. `company` is the
 * company of the record, which MSG-CHUNG-08 names. `isForm`: the form of a request, which says of a
 * lost connection that nothing was saved (MSG-CHUNG-34).
 */
export const usePayrollRefusalText = (
  company: string,
  { isForm = false }: { isForm?: boolean } = {},
) => {
  const { t, i18n } = useTranslation('payrollRequest');
  const { t: tCommon } = useTranslation('common');
  return (error: unknown): string | null => {
    if (!error) return null;
    const code = readRefusalCode(error);
    if (code && i18n.exists(`payrollRequest:error.${code}`)) {
      return t(`error.${code}`, { company });
    }
    return tCommon(isForm && isSaveLost(error) ? 'error.notSaved' : getErrorTextKey(error));
  };
};
