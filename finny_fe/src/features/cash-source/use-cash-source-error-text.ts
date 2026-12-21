import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getCashSourceErrorText, getCashSourceFieldErrorText } from './cash-source-error-text';

import type { IApiFieldError } from '@finny/shared';

import type { ICashSourceErrorTextContext } from './cash-source-error-text';

/** The words of the cash sources for the user signed in now. */
const useCashSourceErrorContext = (): ICashSourceErrorTextContext => {
  const { t } = useTranslation('cashSource');
  const { t: tApproval } = useTranslation('approval');
  const { t: tAccount } = useTranslation('account');
  const { t: tCommon } = useTranslation('common');
  const session = useSessionQuery().data;
  return {
    t,
    tApproval,
    tAccount,
    tCommon,
    companyName: session?.activeCompany?.name ?? '',
    isAdministrator: session?.isAdministrator === true,
  };
};

/** The sentence of a failed request on the cash sources. */
export const useCashSourceErrorText = (): ((error: unknown) => string) => {
  const context = useCashSourceErrorContext();
  return (error) => getCashSourceErrorText(error, context);
};

/** The sentence of one wrong field of the form. */
export const useCashSourceFieldErrorText = (): ((fieldError: IApiFieldError) => string) => {
  const context = useCashSourceErrorContext();
  return (fieldError) => getCashSourceFieldErrorText(fieldError, context);
};
