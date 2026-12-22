import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getSampleEntryErrorText } from './sample-entry-error-text';

/** The sentence of a failed request on the sample entries, for the user signed in now. */
export const useSampleEntryErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('sampleEntry');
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
  return (error) => getSampleEntryErrorText(error, context);
};
