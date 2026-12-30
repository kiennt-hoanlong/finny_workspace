import { useMemo } from 'react';

import { isForeignBank, PARTNER_FOREIGN_BANK_NAME_MAX_LENGTH } from '@finny/shared';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel } from '@mindra-ui';

import { useBanksQuery } from '../use-partner-bank-accounts';
import { BankLookup } from './bank-lookup';
import styles from './partner-bank-account-dialog.module.css';
import formStyles from './partner-form.module.css';
import { PartnerTextField } from './partner-text-field';

import type { TAddPartnerBankAccountFormApi } from '../use-partner-bank-account-form';

interface IBankAccountBankFieldsProps {
  form: TAddPartnerBankAccountFormApi;
  /** Prefix of the field ids, unique to the dialog. */
  id: string;
  /** The partner is marked "Nước ngoài": "Ngân hàng nước ngoài" is among its banks (QT-27.1 d). */
  isForeignPartner: boolean;
}

/**
 * What a saved account keeps for good (table 4.5, fields 1 to 2): the bank and the number, and
 * between them, at "Ngân hàng nước ngoài", the name and the SWIFT code of the bank, typed in.
 */
export const BankAccountBankFields = ({
  form,
  id,
  isForeignPartner,
}: IBankAccountBankFieldsProps) => {
  const { t } = useTranslation('partner');
  const { data, isError, isPending } = useBanksQuery();
  const { control, register, formState } = form;
  const { errors } = formState;
  // Together they are what is taken (QT-08): a change to one of them checks the others again.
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
    rules: { deps: ['foreignBankName', 'swiftCode', 'accountNo'] },
  });
  const banks = useMemo(
    () => (data ?? []).filter((bank) => isForeignPartner || !isForeignBank(bank)),
    [data, isForeignPartner],
  );
  const isTypedIn = banks.some((bank) => bank.id === bankId && isForeignBank(bank));

  // Taking the same bank again changes nothing: a 409 of the account still stands.
  const handleBankChange = (next: string | null): void => {
    if ((next ?? '') !== bankId) onBankChange(next ?? '');
  };
  const getErrorText = (message?: string): string | undefined => (message ? t(message) : undefined);
  const bankError = isError ? t('bank.banksFailed') : getErrorText(errors.bankId?.message);

  return (
    <div className={styles.row}>
      <Field data-invalid={Boolean(bankError)}>
        <FieldLabel className={formStyles.required} htmlFor={`${id}-bank`}>
          {t('bank.column.bank')}
        </FieldLabel>
        <BankLookup
          ref={bankRef}
          aria-required
          aria-invalid={Boolean(errors.bankId)}
          banks={banks}
          id={`${id}-bank`}
          // Never disabled: the dialog opens on this field even while the catalogue loads, and
          // a field that loses the focus to a failed catalogue would drop it out of the dialog.
          isError={isError}
          isLoading={isPending}
          loadingText={t('bank.lookup.loading')}
          name={bankName}
          onBlur={onBankBlur}
          onValueChange={handleBankChange}
          placeholder={t('bank.bankPlaceholder')}
          value={bankId}
        />
        <FieldError>{bankError}</FieldError>
      </Field>
      {isTypedIn ? (
        <>
          <PartnerTextField
            isRequired
            autoComplete="off"
            error={getErrorText(errors.foreignBankName?.message)}
            id={`${id}-foreign-bank-name`}
            label={t('bank.foreign.name')}
            maxLength={PARTNER_FOREIGN_BANK_NAME_MAX_LENGTH}
            placeholder={t('bank.foreign.namePlaceholder')}
            {...register('foreignBankName')}
          />
          <PartnerTextField
            isRequired
            aria-invalid={Boolean(errors.swiftCode)}
            autoComplete="off"
            error={getErrorText(errors.swiftCode?.message)}
            id={`${id}-swift-code`}
            label={t('bank.foreign.swiftCode')}
            placeholder={t('bank.foreign.swiftCodePlaceholder')}
            {...register('swiftCode', { deps: ['bankId', 'accountNo'] })}
          />
        </>
      ) : null}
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
        {...register('accountNo', { deps: ['bankId', 'swiftCode'] })}
      />
    </div>
  );
};
