import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, NumberInput } from '@mindra-ui';

import styles from './partner-form.module.css';

import type { TPartnerFormApi } from '../use-partner-form';

type TPartnerFormControl = TPartnerFormApi['control'];

interface ICreditDaysBoxProps {
  control: TPartnerFormControl;
  name: 'receivableCreditDays' | 'payableCreditDays';
  id: string;
  label: string;
  /** Id of the message under the pair: a box holding a wrong value points at it. */
  errorId: string;
}

/**
 * One box of the pair: a whole number of days, or nothing. `NumberInput` reports a number rather
 * than an input event, so the form reaches it through `Controller` instead of `register`.
 */
const CreditDaysBox = ({ control, name, id, label, errorId }: ICreditDaysBoxProps) => (
  <div className={styles.creditDaysBox}>
    <FieldLabel className={styles.creditDaysLabel} htmlFor={id}>
      {label}
    </FieldLabel>
    <Controller
      control={control}
      name={name}
      render={({ field: { ref, onBlur, onChange, value }, fieldState: { invalid } }) => (
        <NumberInput
          ref={ref}
          aria-describedby={invalid ? errorId : undefined}
          aria-invalid={invalid}
          autoComplete="off"
          id={id}
          name={name}
          onBlur={onBlur}
          onValueChange={onChange}
          value={value}
        />
      )}
    />
  </div>
);

interface IPartnerCreditDaysFieldProps {
  control: TPartnerFormControl;
  /** Prefix of the ids of the title, the two boxes and the message. */
  id: string;
  /** Translated message of a box that holds a wrong value. */
  error?: string;
}

/**
 * "Số ngày được nợ mặc định", field 15 of table 4.2: how long the partner may owe us (receivable,
 * account 131) and how long we may owe the partner (payable, account 331). Design 4.2 draws one
 * box at this place; the two boxes share it under one title, as the detail page shows them.
 */
export const PartnerCreditDaysField = ({ control, id, error }: IPartnerCreditDaysFieldProps) => {
  const { t } = useTranslation('partner');
  const titleId = `${id}-title`;
  const errorId = `${id}-error`;

  return (
    <Field aria-labelledby={titleId} data-invalid={Boolean(error)}>
      <span className={cn(styles.groupTitle, 'mindra-text-sm-medium')} id={titleId}>
        {t('field.creditDays')}
      </span>
      <div className={styles.creditDays}>
        <CreditDaysBox
          control={control}
          errorId={errorId}
          id={`${id}-receivable`}
          label={t('form.receivableCreditDays')}
          name="receivableCreditDays"
        />
        <CreditDaysBox
          control={control}
          errorId={errorId}
          id={`${id}-payable`}
          label={t('form.payableCreditDays')}
          name="payableCreditDays"
        />
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
};
