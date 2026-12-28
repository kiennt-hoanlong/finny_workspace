import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getNumberingErrorText } from './numbering-error-text';
import { useNumberingAdvice } from './use-numbering-advice';

import type { INumberingErrorText } from './numbering-error-text';

/** The sentence of a failed write on the numbering rules, for the user signed in now. */
export const useNumberingErrorText = (): ((error: unknown) => INumberingErrorText) => {
  const { t } = useTranslation('numberingRule');
  const { t: tAccount } = useTranslation('account');
  const { t: tCommon } = useTranslation('common');
  const session = useSessionQuery().data;
  const advice = useNumberingAdvice();
  const context = {
    t,
    tAccount,
    tCommon,
    companyName: session?.activeCompany?.name ?? '',
    isAdministrator: session?.isAdministrator === true,
    advice,
  };
  return (error) => getNumberingErrorText(error, context);
};
