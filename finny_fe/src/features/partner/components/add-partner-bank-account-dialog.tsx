import { useId } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode } from '@/lib';
import { Callout, Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { getBankAccountErrorText } from '../bank-account-format';
import { useAddPartnerBankAccountForm } from '../use-partner-bank-account-form';
import { useBanksQuery, useCreatePartnerBankAccountMutation } from '../use-partner-bank-accounts';
import { PartnerBankAccountDetailFields } from './partner-bank-account-detail-fields';
import { PartnerBankAccountDialogFrame } from './partner-bank-account-dialog-frame';
import styles from './partner-bank-account-dialog.module.css';
import formStyles from './partner-form.module.css';
import { PartnerTextField } from './partner-text-field';

interface IAddPartnerBankAccountDialogProps {
  partnerId: string;
  onClose: () => void;
}

/** Error of the bank and the number when the partner has that account already: red, no text. */
const TAKEN = 'taken';

interface ISaveNoticeProps {
  isTaken: boolean;
  error: Error | null;
}

/** Callout above the fields: the account the partner already has, or why the save failed. */
const SaveNotice = ({ isTaken, error }: ISaveNoticeProps) => {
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
  return (
    <Callout title={t('bank.saveFailed')} tone="destructive">
      {getBankAccountErrorText(error, t)}
    </Callout>
  );
};

/** Dialog "Thêm tài khoản" of design 4.5 (P0-T17-S1, P0-T17-S2). */
export const AddPartnerBankAccountDialog = ({
  partnerId,
  onClose,
}: IAddPartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const id = useId();
  const banks = useBanksQuery();
  const create = useCreatePartnerBankAccountMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useAddPartnerBankAccountForm();

  const handleSave = handleSubmit((input) => {
    create.mutate(
      { partnerId, input },
      {
        onSuccess: onClose,
        onError: (error) => {
          if (!hasErrorCode(error, EApiErrorCode.PartnerBankAccountTaken)) return;
          setError('bankId', { type: TAKEN });
          setError('accountNo', { type: TAKEN }, { shouldFocus: true });
        },
      },
    );
  });

  const getErrorText = (message?: string): string | undefined => (message ? t(message) : undefined);
  const isTaken = errors.bankId?.type === TAKEN || errors.accountNo?.type === TAKEN;
  const bankError = banks.isError ? t('bank.banksFailed') : getErrorText(errors.bankId?.message);

  return (
    <PartnerBankAccountDialogFrame
      description={t('bank.addDescription')}
      isSaving={create.isPending}
      notice={<SaveNotice error={create.error} isTaken={isTaken} />}
      onClose={onClose}
      onSubmit={handleSave}
      title={t('bank.addTitle')}
    >
      <div className={styles.row}>
        <Field data-invalid={Boolean(bankError)}>
          <FieldLabel className={formStyles.required} htmlFor={`${id}-bank`}>
            {t('bank.column.bank')}
          </FieldLabel>
          {/* The pair is what is taken: a change to either one checks the other again. */}
          <Select
            aria-required
            aria-invalid={Boolean(errors.bankId)}
            className={styles.select}
            disabled={!banks.data}
            id={`${id}-bank`}
            {...register('bankId', { deps: ['accountNo'] })}
          >
            <SelectOption disabled value="">
              {t('bank.bankPlaceholder')}
            </SelectOption>
            {banks.data?.map((bank) => (
              <SelectOption key={bank.id} value={bank.id}>
                {bank.name}
              </SelectOption>
            ))}
          </Select>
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
        holder={register('accountHolder')}
        holderError={getErrorText(errors.accountHolder?.message)}
        id={id}
        isDefault={register('isDefault')}
      />
    </PartnerBankAccountDialogFrame>
  );
};
