import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { composePartnerBankAccountFormSchema, partnerBankAccountEditFormSchema } from './schemas';

import type { IPartnerBankAccount } from '@finny/shared';

import type {
  TPartnerBankAccountEditFormInput,
  TPartnerBankAccountEditFormValues,
  TPartnerBankAccountFormInput,
  TPartnerBankAccountFormValues,
} from './schemas';

const EMPTY_BANK_ACCOUNT_FORM: TPartnerBankAccountFormValues = {
  bankId: '',
  foreignBankName: '',
  swiftCode: '',
  accountNo: '',
  accountHolder: '',
  branch: '',
  isDefault: false,
};

interface IAddBankAccountFormOptions {
  /** The account is the default whatever the box says (QT-07 b, e): the box starts ticked. */
  isDefault: boolean;
  /** "Ngân hàng nước ngoài" of the bank catalogue, once it is read. */
  foreignBankId?: string;
}

/** The form of dialog "Thêm tài khoản" (design 4.5), empty. */
export const useAddPartnerBankAccountForm = ({
  isDefault,
  foreignBankId,
}: IAddBankAccountFormOptions) =>
  useForm<TPartnerBankAccountFormValues, unknown, TPartnerBankAccountFormInput>({
    resolver: zodResolver(composePartnerBankAccountFormSchema(foreignBankId)),
    defaultValues: { ...EMPTY_BANK_ACCOUNT_FORM, isDefault },
    // `submitBankAccountForm` moves the focus: the boxes of a foreign bank come after the others.
    shouldFocusError: false,
  });

export type TAddPartnerBankAccountFormApi = ReturnType<typeof useAddPartnerBankAccountForm>;

/** The boxes as table 4.5 lists them, and as the dialog shows them. */
const BOX_ORDER = [
  'bankId',
  'foreignBankName',
  'swiftCode',
  'accountNo',
  'accountHolder',
  'branch',
] as const satisfies (keyof TPartnerBankAccountFormValues)[];

/** "Lưu": hands over a valid form. Of a refused one, the first box at fault takes the focus. */
export const submitBankAccountForm = (
  form: TAddPartnerBankAccountFormApi,
  onValid: (input: TPartnerBankAccountFormInput) => void,
) =>
  form.handleSubmit(onValid, (errors) => {
    const box = BOX_ORDER.find((name) => errors[name] !== undefined);
    if (box) form.setFocus(box);
  });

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
