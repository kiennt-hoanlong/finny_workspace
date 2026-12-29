import { useMemo } from 'react';

import {
  CASH_SOURCE_ACCOUNT_NUMBER_MAX_LENGTH,
  CASH_SOURCE_BRANCH_MAX_LENGTH,
  ECashSourceKind,
  isForeignBank,
} from '@finny/shared';
import { useController, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { BankLookup } from '@/features/partner';
import { cn, Field, FieldError, FieldLabel, LimitedInput, Select, SelectOption } from '@mindra-ui';

import { CashSourceWalletField } from './cash-source-wallet-field';
import styles from './cash-source.module.css';
import { ReadOnlyField } from './read-only-field';

import type { ICashSourceFieldsProps } from '../types-form';

/**
 * "Loại nguồn", the bank or the wallet provider, "Số tài khoản" and "Chi nhánh" (Bảng 4.16 rows
 * 4 to 7). The bank and the number show for a bank or an e-wallet; for an e-wallet the bank is
 * "Nhà cung cấp ví", picked or typed. Kind, bank and number are locked once confirmed (QT-59 f).
 */
export const CashSourceBankFields = ({
  form,
  rules,
  errorOf,
  source,
  lists,
}: ICashSourceFieldsProps) => {
  const { t } = useTranslation('cashSource');
  const { banks } = lists;
  const kind = useWatch({ control: form.control, name: 'kind' });
  const {
    field: { ref: bankRef, name: bankField, value: bankId, onChange: onBankChange, onBlur },
  } = useController({ control: form.control, name: 'bankId' });
  const isLocked = rules.areConfirmedFieldsLocked || rules.isOnlyNameEditable;
  const bankName = banks.data?.find(({ id }) => id === bankId)?.shortName ?? '';
  // Not "Ngân hàng nước ngoài" (Bảng 4.16 dòng 5). A source that has the row keeps it: `bankName` reads the whole catalogue.
  const offered = useMemo(
    () => banks.data?.filter((bank) => !isForeignBank(bank)) ?? [],
    [banks.data],
  );
  // What 3c and 3e said was about the kind before.
  const dropKindErrors = (): void =>
    form.clearErrors(['bankId', 'accountNumber', 'maxCashBalance']);
  const hasAccount = kind !== ECashSourceKind.Cash;

  const renderBank = () => {
    if (kind === ECashSourceKind.EWallet) {
      return isLocked ? (
        <ReadOnlyField
          id="cash-source-wallet"
          label={t('field.walletProvider')}
          value={source?.bank?.shortName ?? source?.walletProvider ?? ''}
        />
      ) : (
        <CashSourceWalletField
          banks={offered}
          errorOf={errorOf}
          form={form}
          isError={banks.failure !== null}
          isLoading={banks.waiting !== null}
        />
      );
    }
    if (isLocked) {
      return <ReadOnlyField id="cash-source-bank" label={t('field.bank')} value={bankName} />;
    }
    return (
      <Field data-invalid={Boolean(errorOf('bankId'))}>
        <FieldLabel className={styles.required} htmlFor="cash-source-bank">
          {t('field.bank')}
        </FieldLabel>
        <BankLookup
          ref={bankRef}
          aria-invalid={Boolean(errorOf('bankId'))}
          banks={offered}
          id="cash-source-bank"
          isError={banks.failure !== null}
          isLoading={banks.waiting !== null}
          name={bankField}
          onBlur={onBlur}
          onValueChange={(next) => onBankChange(next ?? '')}
          placeholder={t('field.bankPlaceholder')}
          value={bankId === '' ? null : bankId}
        />
        <FieldError>{errorOf('bankId')}</FieldError>
      </Field>
    );
  };

  return (
    <>
      {isLocked ? (
        <ReadOnlyField id="cash-source-kind" label={t('field.kind')} value={t(`kind.${kind}`)} />
      ) : (
        <Field>
          <FieldLabel className={styles.required} htmlFor="cash-source-kind">
            {t('field.kind')}
          </FieldLabel>
          <Select id="cash-source-kind" {...form.register('kind', { onChange: dropKindErrors })}>
            {Object.values(ECashSourceKind).map((value) => (
              <SelectOption key={value} value={value}>
                {t(`kind.${value}`)}
              </SelectOption>
            ))}
          </Select>
        </Field>
      )}
      {hasAccount ? renderBank() : null}
      {hasAccount ? (
        <Field data-invalid={Boolean(errorOf('accountNumber'))}>
          <FieldLabel
            className={cn(kind === ECashSourceKind.Bank && styles.required)}
            htmlFor="cash-source-number"
          >
            {t('field.accountNumber')}
          </FieldLabel>
          <LimitedInput
            aria-invalid={Boolean(errorOf('accountNumber'))}
            className={cn(isLocked && styles.readOnly)}
            cutNote={t('error.accountNumberCut')}
            id="cash-source-number"
            maxLength={CASH_SOURCE_ACCOUNT_NUMBER_MAX_LENGTH}
            readOnly={isLocked}
            {...form.register('accountNumber')}
          />
          <FieldError>{errorOf('accountNumber')}</FieldError>
        </Field>
      ) : null}
      <Field data-invalid={Boolean(errorOf('branch'))}>
        <FieldLabel htmlFor="cash-source-branch">{t('field.branch')}</FieldLabel>
        <LimitedInput
          className={cn(rules.isOnlyNameEditable && styles.readOnly)}
          cutNote={t('error.branchCut')}
          id="cash-source-branch"
          maxLength={CASH_SOURCE_BRANCH_MAX_LENGTH}
          readOnly={rules.isOnlyNameEditable}
          {...form.register('branch')}
        />
        <FieldError>{errorOf('branch')}</FieldError>
      </Field>
    </>
  );
};
