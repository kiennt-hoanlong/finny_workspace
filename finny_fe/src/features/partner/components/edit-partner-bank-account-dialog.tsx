import { useEffect, useId } from 'react';

import { useTranslation } from 'react-i18next';

import { getStandingRefusal } from '@/lib';
import { Callout, Field, FieldLabel, Select, SelectOption, ToastOutlet } from '@mindra-ui';

import {
  findDefaultMove,
  getBankAccountBankLabel,
  getBankAccountErrorText,
  revealBankAccount,
} from '../bank-account-format';
import { useAccountHolderQuestion } from '../use-account-holder-question';
import { useEditPartnerBankAccountForm } from '../use-partner-bank-account-form';
import {
  usePartnerBankAccountsQuery,
  useUpdatePartnerBankAccountMutation,
} from '../use-partner-bank-accounts';
import { usePartnerNumberReveal } from '../use-partner-number-reveal';
import { usePartnerToast } from '../use-partner-toast';
import { AccountHolderQuestion } from './account-holder-question';
import { BankAccountCeoNotice } from './bank-account-ceo-notice';
import { PartnerBankAccountDetailFields } from './partner-bank-account-detail-fields';
import styles from './partner-bank-account-dialog.module.css';
import { PartnerFormDialogFrame } from './partner-form-dialog-frame';
import { PartnerRevealButton } from './partner-reveal-button';
import { PartnerTextField } from './partner-text-field';

import type { IPartner, IPartnerBankAccount, IUpdatePartnerBankAccountInput } from '@finny/shared';

import type { TPartnerBankAccountEditFormInput } from '../schemas';

interface IEditPartnerBankAccountDialogProps {
  partner: Pick<IPartner, 'id' | 'kind' | 'name' | 'aliases' | 'updatedAt'>;
  account: IPartnerBankAccount;
  onClose: () => void;
}

/**
 * What a save sends. "Mặc định" goes only when the user changed it, so that saving the holder
 * does not take the default from an account that was given it in the meantime. The save names
 * the version of the account the form was filled from: once someone else has saved the account,
 * it is refused (409 `RECORD_CHANGED`) rather than written over theirs.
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
 * and the line under the number says why (UC 4.5, 4a; QT-27.2 a). Both fields point to it. The
 * number of a person comes masked, whatever the page behind shows, with a "Hiện" of its own
 * (QT-34 c).
 */
export const EditPartnerBankAccountDialog = ({
  partner,
  account,
  onClose,
}: IEditPartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const id = useId();
  const numberId = `${id}-account-no`;
  // The id `PartnerTextField` gives the hint under the number, which the bank points to too.
  const numberHintId = `${numberId}-hint`;
  const accounts = usePartnerBankAccountsQuery(partner.id);
  const reveal = usePartnerNumberReveal(partner);
  const update = useUpdatePartnerBankAccountMutation((saved) => {
    onClose();
    toast.showBankAccountDone('saved', saved);
  });
  const { register, handleSubmit, formState, setFocus } = useEditPartnerBankAccountForm(account);
  const { errors, isDirty } = formState;
  const refusal = getStandingRefusal(formState, update.error);
  const move =
    update.variables && findDefaultMove(accounts.data ?? [], account.id, update.variables.input);

  // The first box to type in, not "Hiện" before it: a key meant for the box would show the number,
  // and each showing is a line of the log.
  useEffect(() => setFocus('accountHolder'), [setFocus]);

  const holder = useAccountHolderQuestion(
    partner,
    (values: TPartnerBankAccountEditFormInput) => {
      update.mutate({
        partnerId: partner.id,
        accountId: account.id,
        input: toUpdateInput(values, account),
      });
    },
    account.accountHolder,
  );
  const handleSave = handleSubmit(holder.save);

  const getErrorText = (message?: string): string | undefined => (message ? t(message) : undefined);
  const notice = refusal ? (
    <Callout title={t('bank.saveFailed')} tone="destructive">
      {getBankAccountErrorText(refusal, 'save', t, tCommon, move)}
    </Callout>
  ) : null;

  return (
    <>
      <PartnerFormDialogFrame
        isDirty={isDirty}
        isSaving={update.isPending}
        notice={notice}
        onClose={onClose}
        onSubmit={handleSave}
        title={t('bank.editTitle')}
      >
        <BankAccountCeoNotice partnerId={partner.id} />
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
              <SelectOption value={account.bank.id}>
                {getBankAccountBankLabel(account)}
              </SelectOption>
            </Select>
          </Field>
          <PartnerTextField
            disabled
            hint={t('bank.numberLocked')}
            id={numberId}
            label={t('bank.column.accountNo')}
            value={revealBankAccount(account, reveal.shown).accountNo}
            suffix={
              reveal.canReveal ? (
                <PartnerRevealButton field={t('bank.column.accountNo')} reveal={reveal} size="md" />
              ) : null
            }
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
        {/* Why the number could not be shown, over the dialog, which stays open. */}
        <ToastOutlet />
      </PartnerFormDialogFrame>
      <AccountHolderQuestion {...holder.question} />
    </>
  );
};
