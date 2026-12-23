import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getVoucherTypeErrorText } from './voucher-type-error-text';

/** The sentence of a failed request on the voucher types, for the user signed in now. */
export const useVoucherTypeErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('voucherType');
  const { t: tAccount } = useTranslation('account');
  const { t: tCommon } = useTranslation('common');
  const session = useSessionQuery().data;
  const context = {
    t,
    tAccount,
    tCommon,
    companyName: session?.activeCompany?.name ?? '',
    isAdministrator: session?.isAdministrator === true,
  };
  return (error) => getVoucherTypeErrorText(error, context);
};
