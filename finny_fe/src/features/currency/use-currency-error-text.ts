import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getCurrencyErrorText } from './currency-error-text';

/** The sentence of a failed request on the currencies, for the user signed in now. */
export const useCurrencyErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('currency');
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
  return (error) => getCurrencyErrorText(error, context);
};
