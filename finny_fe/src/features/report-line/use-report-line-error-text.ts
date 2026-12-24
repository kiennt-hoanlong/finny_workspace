import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getReportLineErrorText } from './report-line-error-text';

/** The sentence of a failed request on the report lines, for the user signed in now. */
export const useReportLineErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('reportLine');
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
  return (error) => getReportLineErrorText(error, context);
};
