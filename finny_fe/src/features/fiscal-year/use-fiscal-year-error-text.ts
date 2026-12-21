import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getFiscalYearErrorText } from './fiscal-year-error-text';

/** The sentence of a failed request on the fiscal years, for the user signed in now. */
export const useFiscalYearErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('fiscalYear');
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
  return (error) => getFiscalYearErrorText(error, context);
};
