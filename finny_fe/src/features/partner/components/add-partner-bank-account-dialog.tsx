import { useId } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getStandingRefusal, hasErrorCode } from '@/lib';
import { Callout, Field, FieldError, FieldLabel } from '@mindra-ui';

import { getBankAccountErrorText } from '../bank-account-format';
import { useAccountHolderQuestion } from '../use-account-holder-question';
import { useAddPartnerBankAccountForm } from '../use-partner-bank-account-form';
import { useBanksQuery, useCreatePartnerBankAccountMutation } from '../use-partner-bank-accounts';
import { usePartnerToast } from '../use-partner-toast';
import { AccountHolderQuestion } from './account-holder-question';
import { BankAccountCeoNotice } from './bank-account-ceo-notice';
import { BankLookup } from './bank-lookup';
import { PartnerBankAccountDetailFields } from './partner-bank-account-detail-fields';
import styles from './partner-bank-account-dialog.module.css';
import { PartnerFormDialogFrame } from './partner-form-dialog-frame';
import formStyles from './partner-form.module.css';
import { PartnerTextField } from './partner-text-field';

import type { IPartner } from '@finny/shared';

import type { TPartnerBankAccountFormInput } from '../schemas';
import type { TDefaultAccountLock } from '../types';

interface IAddPartnerBankAccountDialogProps {
  partner: Pick<IPartner, 'id' | 'name' | 'aliases'>;
  /** Why the account will be the default whatever the user ticks, as the dialog opened. */
  defaultLock?: TDefaultAccountLock;
  onClose: () => void;
  /** Once the account is among those of the partner. */
  onAdded: () => void;
}

/** Error of the bank and the number when the partner has that account already: red, no text. */
const TAKEN = 'taken';

interface ISaveNoticeProps {
  isTaken: boolean;
  error: Error | null;
  /** The account was to take the flag from the default one. */
  wasToBeDefault: boolean;
}

/** Callout above the fields: the account the partner already has, or why the save failed. */
const SaveNotice = ({ isTaken, error, wasToBeDefault }: ISaveNoticeProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');

  if (isTaken) {
    return (
      <Callout title={t('bank.takenTitle')} tone="destructive">
        {t('bank.takenDescription')}
      </Callout>
    );
  }
  // Once the bank or the number changes, the 409 has nothing more to say.
  if (!error || hasErrorCode(error, EApiErrorCode.PartnerBankAccountTaken)) return null;
  return (
    <Callout title={t('bank.saveFailed')} tone="destructive">
      {getBankAccountErrorText(error, 'save', t, tCommon, wasToBeDefault ? 'save' : undefined)}
    </Callout>
  );
};

/** Dialog "Thêm tài khoản" of design 4.5 (P0-T17-S1, P0-T17-S2). */
export const AddPartnerBankAccountDialog = ({
  partner,
  defaultLock,
  onClose,
  onAdded,
}: IAddPartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const toast = usePartnerToast();
  const id = useId();
  const banks = useBanksQuery();
  const create = useCreatePartnerBankAccountMutation((account) => {
    onClose();
    onAdded();
    toast.showBankAccountDone('added', account);
  });
  const isDefaultAnyway = defaultLock !== undefined;
  const { control, register, handleSubmit, setError, formState } =
    useAddPartnerBankAccountForm(isDefaultAnyway);
  const { errors, isDirty } = formState;
  // The pair is what is taken: a change to either one checks the other again.
  const {
    field: {
      ref: bankRef,
      name: bankName,
      value: bankId,
      onChange: onBankChange,
      onBlur: onBankBlur,
    },
  } = useController({
    control,
    name: 'bankId',
    rules: { deps: ['accountNo'] },
  });

  const holder = useAccountHolderQuestion(partner, (input: TPartnerBankAccountFormInput) => {
    create.mutate(
      // Locked, the box only shows what the backend does anyway (QT-07 b, e), from its own data.
      // Asking for the flag would take it from an account that got it meanwhile elsewhere, which
      // the list behind the dialog may not show yet.
      { partnerId: partner.id, input: isDefaultAnyway ? { ...input, isDefault: false } : input },
      {
        onError: (error) => {
          if (!hasErrorCode(error, EApiErrorCode.PartnerBankAccountTaken)) return;
          setError('bankId', { type: TAKEN });
          setError('accountNo', { type: TAKEN }, { shouldFocus: true });
        },
      },
    );
  });
  const handleSave = handleSubmit(holder.save);

  // Taking the same bank again changes nothing: a 409 of the pair still stands.
  const handleBankChange = (next: string | null): void => {
    if ((next ?? '') !== bankId) onBankChange(next ?? '');
  };
  const getErrorText = (message?: string): string | undefined => (message ? t(message) : undefined);
  const isTaken = errors.bankId?.type === TAKEN || errors.accountNo?.type === TAKEN;
  const bankError = banks.isError ? t('bank.banksFailed') : getErrorText(errors.bankId?.message);

  return (
    <>
      <PartnerFormDialogFrame
        description={t('bank.addDescription')}
        isDirty={isDirty}
        isSaving={create.isPending}
        onClose={onClose}
        onSubmit={handleSave}
        title={t('bank.addTitle')}
        notice={
          <SaveNotice
            error={getStandingRefusal(formState, create.error)}
            isTaken={isTaken}
            wasToBeDefault={create.variables?.input.isDefault === true}
          />
        }
      >
        <BankAccountCeoNotice partnerId={partner.id} />
        <div className={styles.row}>
          <Field data-invalid={Boolean(bankError)}>
            <FieldLabel className={formStyles.required} htmlFor={`${id}-bank`}>
              {t('bank.column.bank')}
            </FieldLabel>
            <BankLookup
              ref={bankRef}
              aria-required
              aria-invalid={Boolean(errors.bankId)}
              banks={banks.data ?? []}
              id={`${id}-bank`}
              // Never disabled: the dialog opens on this field even while the catalogue loads, and
              // a field that loses the focus to a failed catalogue would drop it out of the dialog.
              isError={banks.isError}
              isLoading={banks.isPending}
              loadingText={t('bank.lookup.loading')}
              name={bankName}
              onBlur={onBankBlur}
              onValueChange={handleBankChange}
              placeholder={t('bank.bankPlaceholder')}
              value={bankId}
            />
            <FieldError>{bankError}</FieldError>
          </Field>
          <PartnerTextField
            isRequired
            aria-invalid={Boolean(errors.accountNo)}
            autoComplete="off"
            error={getErrorText(errors.accountNo?.message)}
            hint={t('bank.accountNoHint')}
            id={`${id}-account-no`}
            label={t('bank.column.accountNo')}
            // No `maxLength`: a number too long stays as it was typed or pasted, and "Lưu" says so
            // (UC 4.5, 3c). Cut short, it would be the number of another account.
            {...register('accountNo', { deps: ['bankId'] })}
          />
        </div>
        <PartnerBankAccountDetailFields
          branch={register('branch')}
          branchError={getErrorText(errors.branch?.message)}
          defaultLock={defaultLock}
          holder={register('accountHolder')}
          holderError={getErrorText(errors.accountHolder?.message)}
          id={id}
          isDefault={register('isDefault')}
        />
      </PartnerFormDialogFrame>
      <AccountHolderQuestion {...holder.question} />
    </>
  );
};
