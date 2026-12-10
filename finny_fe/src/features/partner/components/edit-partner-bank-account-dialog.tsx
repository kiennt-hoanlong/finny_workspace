import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Callout, Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { getBankAccountErrorText } from '../bank-account-format';
import { useEditPartnerBankAccountForm } from '../use-partner-bank-account-form';
import { useUpdatePartnerBankAccountMutation } from '../use-partner-bank-accounts';
import { PartnerBankAccountDetailFields } from './partner-bank-account-detail-fields';
import { PartnerBankAccountDialogFrame } from './partner-bank-account-dialog-frame';
import styles from './partner-bank-account-dialog.module.css';
import { PartnerTextField } from './partner-text-field';

import type { IPartnerBankAccount, IUpdatePartnerBankAccountInput } from '@finny/shared';

import type { TPartnerBankAccountEditFormInput } from '../schemas';

interface IEditPartnerBankAccountDialogProps {
  partnerId: string;
  account: IPartnerBankAccount;
  onClose: () => void;
}

/**
 * What a save sends. "Mặc định" goes only when the user changed it, so that saving the holder
 * does not take the default from an account that was given it in the meantime.
 */
const toUpdateInput = (
  { isDefault, ...fields }: TPartnerBankAccountEditFormInput,
  account: IPartnerBankAccount,
): IUpdatePartnerBankAccountInput =>
  isDefault === account.isDefault ? fields : { ...fields, isDefault };

/**
 * "Sửa" of an account's menu (P0-T17-S3): the add dialog with the bank and the number locked,
 * as its description warns.
 */
export const EditPartnerBankAccountDialog = ({
  partnerId,
  account,
  onClose,
}: IEditPartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const id = useId();
  const update = useUpdatePartnerBankAccountMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useEditPartnerBankAccountForm(account);

  const handleSave = handleSubmit((values) => {
    update.mutate(
      { partnerId, accountId: account.id, input: toUpdateInput(values, account) },
      { onSuccess: onClose },
    );
  });

  const getErrorText = (message?: string): string | undefined => (message ? t(message) : undefined);
  const notice = update.isError ? (
    <Callout title={t('bank.saveFailed')} tone="destructive">
      {getBankAccountErrorText(update.error, t)}
    </Callout>
  ) : null;

  return (
    <PartnerBankAccountDialogFrame
      description={t('bank.editDescription')}
      isSaving={update.isPending}
      notice={notice}
      onClose={onClose}
      onSubmit={handleSave}
      title={t('bank.editTitle')}
    >
      <div className={styles.row}>
        <Field>
          <FieldLabel htmlFor={`${id}-bank`}>{t('bank.column.bank')}</FieldLabel>
          <Select
            disabled
            className={styles.select}
            defaultValue={account.bank.id}
            id={`${id}-bank`}
          >
            <SelectOption value={account.bank.id}>{account.bank.shortName}</SelectOption>
          </Select>
        </Field>
        <PartnerTextField
          disabled
          defaultValue={account.accountNo}
          id={`${id}-account-no`}
          label={t('bank.column.accountNo')}
        />
      </div>
      <PartnerBankAccountDetailFields
        branch={register('branch')}
        branchError={getErrorText(errors.branch?.message)}
        defaultLock={account.isActive ? undefined : 'inactive'}
        holder={register('accountHolder')}
        holderError={getErrorText(errors.accountHolder?.message)}
        id={id}
        isDefault={register('isDefault')}
      />
    </PartnerBankAccountDialogFrame>
  );
};
