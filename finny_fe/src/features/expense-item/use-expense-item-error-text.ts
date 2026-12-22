import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { getExpenseItemErrorText } from './expense-item-error-text';

/** The sentence of a failed request on the expense items, for the user signed in now. */
export const useExpenseItemErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('expenseItem');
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
  return (error) => getExpenseItemErrorText(error, context);
};
