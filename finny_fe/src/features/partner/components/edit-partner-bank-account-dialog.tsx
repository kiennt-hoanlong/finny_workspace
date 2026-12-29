import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Callout, Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { getBankAccountErrorText, nameBankAccount } from '../bank-account-format';
import { useEditPartnerBankAccountForm } from '../use-partner-bank-account-form';
import { useUpdatePartnerBankAccountMutation } from '../use-partner-bank-accounts';
import { usePartnerToast } from '../use-partner-toast';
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
 * does not take the default from an account that was given it in the meantime. The save names
 * the version of the account the form was filled from: once someone else has saved the account,
 * it is refused (409 `CHANGED_SINCE_READ`) rather than written over theirs.
 */
const toUpdateInput = (
  { isDefault, ...fields }: TPartnerBankAccountEditFormInput,
  account: IPartnerBankAccount,
): IUpdatePartnerBankAccountInput => {
  const input = { ...fields, expectedUpdatedAt: account.updatedAt };
  return isDefault === account.isDefault ? input : { ...input, isDefault };
};

/**
 * "Sửa" of an account's menu (P0-T17-S3): the add dialog with the bank and the number locked,
 * and the line under the number says why (UC 4.5, 4a; QT-27.2 a). Both fields point to it.
 */
export const EditPartnerBankAccountDialog = ({
  partnerId,
  account,
  onClose,
}: IEditPartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const toast = usePartnerToast();
  const id = useId();
  const numberId = `${id}-account-no`;
  // The id `PartnerTextField` gives the hint under the number, which the bank points to too.
  const numberHintId = `${numberId}-hint`;
  const update = useUpdatePartnerBankAccountMutation();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useEditPartnerBankAccountForm(account);

  const handleSave = handleSubmit((values) => {
    update.mutate(
      { partnerId, accountId: account.id, input: toUpdateInput(values, account) },
      {
        onSuccess: (saved) => {
          onClose();
          toast.showBankAccountDone('saved', saved);
        },
      },
    );
  });

  const getErrorText = (message?: string): string | undefined => (message ? t(message) : undefined);
  const notice = update.isError ? (
    <Callout title={t('bank.saveFailed')} tone="destructive">
      {getBankAccountErrorText(
        update.error,
        { record: nameBankAccount(account, t), command: 'save' },
        t,
      )}
    </Callout>
  ) : null;

  return (
    <PartnerBankAccountDialogFrame
      isDirty={isDirty}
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
            aria-describedby={numberHintId}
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
          hint={t('bank.numberLocked')}
          id={numberId}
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
