import { useTranslation } from 'react-i18next';

import { findDefaultMove, getBankAccountErrorText } from './bank-account-format';
import {
  usePartnerBankAccountsQuery,
  useUpdatePartnerBankAccountMutation,
} from './use-partner-bank-accounts';
import { usePartnerToast } from './use-partner-toast';

import type { IPartnerBankAccount } from '@finny/shared';

import type { TPartnerBankAccountMenuChange } from './types';

/**
 * "Đặt làm mặc định" and "Dùng lại" of an account's menu (UC 4.5), which send their change at once;
 * "Ngừng dùng" asks first. They name the version of the row they were chosen on: once the account
 * was saved since, the change is refused (409) and the list is read again, rather than the later
 * click winning unseen.
 */
export const usePartnerBankAccountChange = (partnerId: string) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const accounts = usePartnerBankAccountsQuery(partnerId);
  const { mutate, reset, isPending, error, variables } = useUpdatePartnerBankAccountMutation(
    (saved, { input }) => {
      toast.showBankAccountDone(input.isActive ? 'reactivated' : 'saved', saved);
    },
  );

  const describeFailure = (failure: Error): string => {
    const move =
      variables && findDefaultMove(accounts.data ?? [], variables.accountId, variables.input);
    return getBankAccountErrorText(failure, 'change', t, tCommon, move);
  };

  const change = (account: IPartnerBankAccount, input: TPartnerBankAccountMenuChange): void => {
    mutate({
      partnerId,
      accountId: account.id,
      input: { ...input, expectedUpdatedAt: account.updatedAt },
    });
  };

  return {
    change,
    isChanging: isPending,
    /** Why the last change failed. */
    errorText: error ? describeFailure(error) : undefined,
    /** A dialog starts another task: the failure of an earlier menu choice is old news by then. */
    clearError: (): void => {
      if (error) reset();
    },
  };
};
