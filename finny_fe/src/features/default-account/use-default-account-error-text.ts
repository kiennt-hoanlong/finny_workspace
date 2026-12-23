import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getDefaultAccountErrorText } from './default-account-error-text';

/** The sentence of a failed request on the default accounts, for the user signed in now. */
export const useDefaultAccountErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('defaultAccount');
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
  return (error) => getDefaultAccountErrorText(error, context);
};
