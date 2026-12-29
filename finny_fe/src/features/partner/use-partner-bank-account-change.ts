import { useTranslation } from 'react-i18next';

import { isUndoneWrite } from '@/lib';

import { getBankAccountErrorText, hasDefaultBankAccount } from './bank-account-format';
import {
  usePartnerBankAccountsQuery,
  useUpdatePartnerBankAccountMutation,
} from './use-partner-bank-accounts';
import { usePartnerToast } from './use-partner-toast';

import type { IPartnerBankAccount, IUpdatePartnerBankAccountInput } from '@finny/shared';

/** What the change did, as `toast.bank` words it. */
const getDoneAction = ({
  isActive,
}: IUpdatePartnerBankAccountInput): 'saved' | 'reactivated' | 'deactivated' => {
  if (isActive === undefined) return 'saved';
  return isActive ? 'reactivated' : 'deactivated';
};

/**
 * "Đặt làm mặc định", "Ngừng dùng" and "Dùng lại" of an account's menu (UC 4.5), which send their
 * change at once. They name the version of the row they were chosen on: once the account was saved
 * since, the change is refused (409) and the list is read again, rather than the later click
 * winning unseen.
 */
export const usePartnerBankAccountChange = (partnerId: string) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const accounts = usePartnerBankAccountsQuery(partnerId);
  const { mutate, reset, isPending, error, variables } = useUpdatePartnerBankAccountMutation(
    (saved, { input }) => {
      toast.showBankAccountDone(getDoneAction(input), saved);
    },
  );

  const describeFailure = (failure: Error): string => {
    // UC 4.5, 3h: the account was to become the default too (QT-07 e), and neither happened. With
    // another default there was one thing to do, whose failure has the common words.
    const wasToBeDefault =
      variables?.input.isActive === true && !hasDefaultBankAccount(accounts.data ?? []);
    return wasToBeDefault && isUndoneWrite(failure)
      ? t('bank.activateRolledBack')
      : getBankAccountErrorText(failure, 'change', t, tCommon);
  };

  const change = (account: IPartnerBankAccount, input: IUpdatePartnerBankAccountInput): void => {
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
