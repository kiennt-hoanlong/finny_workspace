import { useId } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { hasErrorCode } from '@/lib';
import { Callout, Field, FieldError, FieldLabel } from '@mindra-ui';

import { getBankAccountErrorText } from '../bank-account-format';
import { useAddPartnerBankAccountForm } from '../use-partner-bank-account-form';
import { useBanksQuery, useCreatePartnerBankAccountMutation } from '../use-partner-bank-accounts';
import { usePartnerToast } from '../use-partner-toast';
import { BankLookup } from './bank-lookup';
import { PartnerBankAccountDetailFields } from './partner-bank-account-detail-fields';
import { PartnerBankAccountDialogFrame } from './partner-bank-account-dialog-frame';
import styles from './partner-bank-account-dialog.module.css';
import formStyles from './partner-form.module.css';
import { PartnerTextField } from './partner-text-field';

import type { IPartner } from '@finny/shared';

interface IAddPartnerBankAccountDialogProps {
  partner: Pick<IPartner, 'id' | 'code'>;
  /** The partner had no account, active or not, when the dialog opened (QT-07 b). */
  isFirstAccount: boolean;
  onClose: () => void;
}

/** Error of the bank and the number when the partner has that account already: red, no text. */
const TAKEN = 'taken';

interface ISaveNoticeProps {
  isTaken: boolean;
  error: Error | null;
  /** The code of the partner the account would be added to. */
  code: string;
}

/** Callout above the fields: the account the partner already has, or why the save failed. */
const SaveNotice = ({ isTaken, error, code }: ISaveNoticeProps) => {
  const { t } = useTranslation('partner');

  if (isTaken) {
    return (
      <Callout title={t('bank.takenTitle')} tone="destructive">
        {t('bank.takenDescription')}
      </Callout>
    );
  }
  // Once the bank or the number changes, the 409 has nothing more to say.
  if (!error || hasErrorCode(error, EApiErrorCode.PartnerBankAccountTaken)) return null;
  const record = t('record.partner', { code });
  return (
    <Callout title={t('bank.saveFailed')} tone="destructive">
      {getBankAccountErrorText(error, { record, command: 'save' }, t)}
    </Callout>
  );
};

/** Dialog "Thêm tài khoản" of design 4.5 (P0-T17-S1, P0-T17-S2). */
export const AddPartnerBankAccountDialog = ({
  partner,
  isFirstAccount,
  onClose,
}: IAddPartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const toast = usePartnerToast();
  const id = useId();
  const banks = useBanksQuery();
  const create = useCreatePartnerBankAccountMutation();
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useAddPartnerBankAccountForm(isFirstAccount);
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

  const handleSave = handleSubmit((input) => {
    create.mutate(
      // For a first account the box only shows what the backend does anyway (QT-07 b), from its
      // own data. Asking for the flag would take it from an account added meanwhile elsewhere,
      // which the list behind the dialog may not show yet.
      { partnerId: partner.id, input: isFirstAccount ? { ...input, isDefault: false } : input },
      {
        onSuccess: (account) => {
          onClose();
          toast.showBankAccountDone('added', account);
        },
        onError: (error) => {
          if (!hasErrorCode(error, EApiErrorCode.PartnerBankAccountTaken)) return;
          setError('bankId', { type: TAKEN });
          setError('accountNo', { type: TAKEN }, { shouldFocus: true });
        },
      },
    );
  });

  // Taking the same bank again changes nothing: a 409 of the pair still stands.
  const handleBankChange = (next: string | null): void => {
    if ((next ?? '') !== bankId) onBankChange(next ?? '');
  };
  const getErrorText = (message?: string): string | undefined => (message ? t(message) : undefined);
  const isTaken = errors.bankId?.type === TAKEN || errors.accountNo?.type === TAKEN;
  const bankError = banks.isError ? t('bank.banksFailed') : getErrorText(errors.bankId?.message);

  return (
    <PartnerBankAccountDialogFrame
      description={t('bank.addDescription')}
      isDirty={isDirty}
      isSaving={create.isPending}
      notice={<SaveNotice code={partner.code} error={create.error} isTaken={isTaken} />}
      onClose={onClose}
      onSubmit={handleSave}
      title={t('bank.addTitle')}
    >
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
          inputMode="numeric"
          label={t('bank.column.accountNo')}
          {...register('accountNo', { deps: ['bankId'] })}
        />
      </div>
      <PartnerBankAccountDetailFields
        branch={register('branch')}
        branchError={getErrorText(errors.branch?.message)}
        defaultLock={isFirstAccount ? 'first' : undefined}
        holder={register('accountHolder')}
        holderError={getErrorText(errors.accountHolder?.message)}
        id={id}
        isDefault={register('isDefault')}
      />
    </PartnerBankAccountDialogFrame>
  );
};
