import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getAccountErrorText } from './account-error-text';

/** The sentence of a failed request on the chart, for the user signed in now. */
export const useAccountErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('account');
  const { t: tCommon } = useTranslation('common');
  const session = useSessionQuery().data;
  const context = {
    t,
    tCommon,
    companyName: session?.activeCompany?.name ?? '',
    isAdministrator: session?.isAdministrator === true,
  };
  return (error) => getAccountErrorText(error, context);
};
