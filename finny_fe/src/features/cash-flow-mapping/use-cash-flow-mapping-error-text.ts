import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getCashFlowMappingErrorText } from './cash-flow-mapping-error-text';

/** The sentence of a failed request on the mapping, for the user signed in now. */
export const useCashFlowMappingErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('cashFlowMapping');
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
  return (error) => getCashFlowMappingErrorText(error, context);
};
