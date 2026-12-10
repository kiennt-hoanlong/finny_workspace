import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { partnerBankAccountEditFormSchema, partnerBankAccountFormSchema } from './schemas';

import type { IPartnerBankAccount } from '@finny/shared';

import type {
  TPartnerBankAccountEditFormInput,
  TPartnerBankAccountEditFormValues,
  TPartnerBankAccountFormInput,
  TPartnerBankAccountFormValues,
} from './schemas';

const EMPTY_BANK_ACCOUNT_FORM: TPartnerBankAccountFormValues = {
  bankId: '',
  accountNo: '',
  accountHolder: '',
  branch: '',
  isDefault: false,
};

/**
 * The form of dialog "Thêm tài khoản" (design 4.5), empty. The partner's first account is the
 * default whatever the box says (QT-07 b), so for it the box starts ticked.
 */
export const useAddPartnerBankAccountForm = (isFirstAccount: boolean) =>
  useForm<TPartnerBankAccountFormValues, unknown, TPartnerBankAccountFormInput>({
    resolver: zodResolver(partnerBankAccountFormSchema),
    defaultValues: { ...EMPTY_BANK_ACCOUNT_FORM, isDefault: isFirstAccount },
  });

export type TAddPartnerBankAccountFormApi = ReturnType<typeof useAddPartnerBankAccountForm>;

/** The form of "Sửa tài khoản", filled with the account: a field without a value is empty. */
export const useEditPartnerBankAccountForm = (account: IPartnerBankAccount) =>
  useForm<TPartnerBankAccountEditFormValues, unknown, TPartnerBankAccountEditFormInput>({
    resolver: zodResolver(partnerBankAccountEditFormSchema),
    defaultValues: {
      accountHolder: account.accountHolder ?? '',
      branch: account.branch ?? '',
      isDefault: account.isDefault,
    },
  });
