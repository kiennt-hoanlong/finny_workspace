import {
  BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  isForeignBank,
  PAYROLL_REQUEST_REASON_MAX_LENGTH,
} from '@finny/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice } from '@/features/approval';
import { bankListOptions } from '@/features/partner';
import { getErrorTextKey, useKeptRead } from '@/lib';
import {
  Field,
  FieldError,
  FieldLabel,
  Input,
  LimitedInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import styles from './payroll-request.module.css';

import type { UseFormReturn } from 'react-hook-form';

import type { TPayrollRequestField, TPayrollRequestFormValues } from '../schemas';

interface IPayrollRequestFieldsProps {
  form: UseFormReturn<TPayrollRequestFormValues>;
  /** The sentence under a field, already translated; `null` when the field is fine. */
  errorOf: (field: TPayrollRequestField) => string | null;
}

const idOf = (field: TPayrollRequestField): string => `payroll-request-${field}`;

/** "Lý do" (Bảng 4.8b row 6): every request has one, a removal nothing else. */
export const PayrollReasonField = ({ form, errorOf }: IPayrollRequestFieldsProps) => {
  const { t } = useTranslation('payrollRequest');
  const { t: tCommon } = useTranslation('common');
  const error = errorOf('reason');
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={idOf('reason')}>{t('field.reason')}</FieldLabel>
      <LimitedInput
        aria-invalid={error ? true : undefined}
        id={idOf('reason')}
        maxLength={PAYROLL_REQUEST_REASON_MAX_LENGTH}
        cutNote={tCommon('input.cut', {
          field: t('field.reason'),
          max: PAYROLL_REQUEST_REASON_MAX_LENGTH,
        })}
        {...form.register('reason')}
      />
      <FieldError>{error}</FieldError>
    </Field>
  );
};

/**
 * The new account (Bảng 4.8b rows 3 to 5, QT-44.1): bank, number, holder. The banks read stay to pick
 * from; banks never read are said here, in the form, which keeps what is typed.
 */
export const PayrollAccountFields = ({ form, errorOf }: IPayrollRequestFieldsProps) => {
  const { t } = useTranslation('payrollRequest');
  const { t: tCommon } = useTranslation('common');
  const bankList = useKeptRead(useQuery(bankListOptions), { isKeptWhenRefused: true });
  // QT-44.1 a: a payroll account is never at "Ngân hàng nước ngoài".
  const banks = bankList.data?.filter((bank) => !isForeignBank(bank)) ?? [];
  const isBankListLost = bankList.failure !== null || bankList.waiting === 'offline';
  const bankError = errorOf('bankId');
  const numberError = errorOf('accountNo');
  const holderError = errorOf('holder');

  return (
    <>
      <Field data-invalid={Boolean(bankError)}>
        <FieldLabel htmlFor={idOf('bankId')}>{t('field.bankId')}</FieldLabel>
        <Select
          aria-invalid={bankError ? true : undefined}
          className={styles.select}
          id={idOf('bankId')}
          {...form.register('bankId')}
        >
          <SelectOption value="">{t('field.bankPlaceholder')}</SelectOption>
          {banks.map(({ id, shortName }) => (
            <SelectOption key={id} value={id}>
              {shortName}
            </SelectOption>
          ))}
        </Select>
        <FieldError>{bankError}</FieldError>
        {isBankListLost ? (
          <ChoiceReadNotice
            describeError={(error) => tCommon(getErrorTextKey(error))}
            reads={[bankList]}
          />
        ) : null}
      </Field>
      <Field data-invalid={Boolean(numberError)}>
        <FieldLabel htmlFor={idOf('accountNo')}>{t('field.accountNo')}</FieldLabel>
        <Input
          aria-invalid={numberError ? true : undefined}
          id={idOf('accountNo')}
          {...form.register('accountNo')}
        />
        <FieldError>{numberError}</FieldError>
      </Field>
      <Field data-invalid={Boolean(holderError)}>
        <FieldLabel htmlFor={idOf('holder')}>{t('field.holder')}</FieldLabel>
        <LimitedInput
          aria-invalid={holderError ? true : undefined}
          id={idOf('holder')}
          maxLength={BANK_ACCOUNT_HOLDER_MAX_LENGTH}
          cutNote={tCommon('input.cut', {
            field: t('field.holder'),
            max: BANK_ACCOUNT_HOLDER_MAX_LENGTH,
          })}
          {...form.register('holder')}
        />
        <FieldError>{holderError}</FieldError>
      </Field>
    </>
  );
};
