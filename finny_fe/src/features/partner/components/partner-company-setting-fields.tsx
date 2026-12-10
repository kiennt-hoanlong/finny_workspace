import { useId } from 'react';

import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, NumberInput } from '@mindra-ui';

import { CREDIT_LIMIT_FRACTION_DIGITS } from '../company-setting-format';
import styles from './edit-partner-company-setting-dialog.module.css';
import { PartnerTextField } from './partner-text-field';

import type { IPartner } from '@finny/shared';

import type { TPartnerCompanySettingFormApi } from '../use-partner-company-settings';

interface IPartnerCreditLimitFieldProps {
  control: TPartnerCompanySettingFormApi['control'];
  id: string;
  /** Translated message of what is wrong with the amount. */
  error?: string;
}

/**
 * "Hạn mức công nợ" (Bảng 4.7 field 4): đồng in the vi-VN form, "500.000.000", at most 2
 * decimals. A minus goes through, so that the message of UC 4.7 3c can name it. The form holds
 * the amount as the decimal text the backend takes, "500000000".
 */
const PartnerCreditLimitField = ({ control, id, error }: IPartnerCreditLimitFieldProps) => {
  const { t } = useTranslation('partner');

  return (
    <Field className={styles.firstColumn} data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{t('companySetting.field.creditLimit')}</FieldLabel>
      <Controller
        control={control}
        name="creditLimit"
        render={({ field: { ref, name, value, onChange, onBlur } }) => (
          <NumberInput
            ref={ref}
            allowNegative
            aria-invalid={Boolean(error)}
            autoComplete="off"
            fractionDigits={CREDIT_LIMIT_FRACTION_DIGITS}
            id={id}
            name={name}
            onBlur={onBlur}
            onValueChange={(amount) => onChange(amount === null ? '' : String(amount))}
            placeholder={t('companySetting.placeholder.empty')}
            value={value === '' ? null : Number(value)}
          />
        )}
      />
      <FieldError>{error}</FieldError>
    </Field>
  );
};

interface IPartnerCompanySettingFieldsProps {
  form: TPartnerCompanySettingFormApi;
  /** The company of the row: the dialog edits its setting only. */
  company: string;
  /** The partner's own terms, which an empty box of days falls back to (QT-09). */
  defaults: Pick<IPartner, 'receivableCreditDays' | 'payableCreditDays'>;
}

/**
 * The fields of Bảng 4.7 in the order of design 4.7. The accounts are text boxes, not the
 * drawn lists: there is no chart of accounts to choose from yet (FIN-02).
 */
export const PartnerCompanySettingFields = ({
  form,
  company,
  defaults,
}: IPartnerCompanySettingFieldsProps) => {
  const { t } = useTranslation('partner');
  const id = useId();
  const {
    control,
    register,
    formState: { errors },
  } = form;

  /** Messages of the schema are i18n keys with their namespace. */
  const getErrorText = (message?: string): string | undefined => (message ? t(message) : undefined);
  /** Under a box of days, while the partner has a term of its own that the box overrides. */
  const getDaysHint = (days: number | null): string | undefined =>
    days === null ? undefined : t('companySetting.daysOverrideHint', { days });

  return (
    <div className={styles.fields}>
      <PartnerTextField
        disabled
        isRequired
        defaultValue={company}
        fieldClassName={styles.wide}
        id={`${id}-company`}
        label={t('companySetting.field.company')}
      />
      <PartnerTextField
        autoComplete="off"
        error={getErrorText(errors.receivableAccountCode?.message)}
        id={`${id}-receivable`}
        inputMode="numeric"
        label={t('companySetting.field.receivableAccount')}
        placeholder={t('companySetting.placeholder.receivable')}
        {...register('receivableAccountCode')}
      />
      <PartnerTextField
        autoComplete="off"
        error={getErrorText(errors.payableAccountCode?.message)}
        id={`${id}-payable`}
        inputMode="numeric"
        label={t('companySetting.field.payableAccount')}
        placeholder={t('companySetting.placeholder.payable')}
        {...register('payableAccountCode')}
      />
      <PartnerCreditLimitField
        control={control}
        error={getErrorText(errors.creditLimit?.message)}
        id={`${id}-limit`}
      />
      <PartnerTextField
        autoComplete="off"
        className={styles.number}
        error={getErrorText(errors.receivableCreditDays?.message)}
        fieldClassName={styles.firstColumn}
        hint={getDaysHint(defaults.receivableCreditDays)}
        id={`${id}-receivable-days`}
        inputMode="numeric"
        label={t('companySetting.field.receivableCreditDays')}
        placeholder={t('companySetting.placeholder.empty')}
        {...register('receivableCreditDays')}
      />
      <PartnerTextField
        autoComplete="off"
        className={styles.number}
        error={getErrorText(errors.payableCreditDays?.message)}
        hint={getDaysHint(defaults.payableCreditDays)}
        id={`${id}-payable-days`}
        inputMode="numeric"
        label={t('companySetting.field.payableCreditDays')}
        placeholder={t('companySetting.placeholder.empty')}
        {...register('payableCreditDays')}
      />
    </div>
  );
};
