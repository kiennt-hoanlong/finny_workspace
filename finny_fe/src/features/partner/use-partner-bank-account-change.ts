import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getBankAccountErrorText, nameBankAccount } from './bank-account-format';
import { useUpdatePartnerBankAccountMutation } from './use-partner-bank-accounts';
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
  const toast = usePartnerToast();
  const { mutate, reset, isPending, error } = useUpdatePartnerBankAccountMutation();
  /** The account changed last: its refusal names it even once the list no longer holds it. */
  const [changed, setChanged] = useState<IPartnerBankAccount | null>(null);

  const change = (account: IPartnerBankAccount, input: IUpdatePartnerBankAccountInput): void => {
    setChanged(account);
    mutate(
      {
        partnerId,
        accountId: account.id,
        input: { ...input, expectedUpdatedAt: account.updatedAt },
      },
      {
        onSuccess: (saved) => {
          toast.showBankAccountDone(getDoneAction(input), saved);
        },
      },
    );
  };

  return {
    change,
    isChanging: isPending,
    /** Why the last change failed. */
    errorText:
      error && changed
        ? getBankAccountErrorText(
            error,
            { record: nameBankAccount(changed, t), command: 'change' },
            t,
          )
        : undefined,
    /** A dialog starts another task: the failure of an earlier menu choice is old news by then. */
    clearError: (): void => {
      if (error) reset();
    },
  };
};
