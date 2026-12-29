import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, Input } from '@mindra-ui';

import { filterTypedDays } from '../typed-days';
import styles from './partner-form.module.css';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';

type TPartnerFormControl = TPartnerFormApi['control'];

interface ICreditDaysBoxProps {
  control: TPartnerFormControl;
  name: 'receivableCreditDays' | 'payableCreditDays';
  id: string;
  label: string;
  /** Id of the message under the pair, when one is shown: a box with a wrong value points at it. */
  errorId?: string;
}

/**
 * One box of the pair: whole days, or nothing. The box keeps the text as typed and the schema
 * reads it, so a wrong value is shown and refused, never read as something else. `Controller`
 * tells each box whether its own value is wrong.
 */
const CreditDaysBox = ({ control, name, id, label, errorId }: ICreditDaysBoxProps) => (
  <div className={styles.creditDaysBox}>
    <FieldLabel className={styles.creditDaysLabel} htmlFor={id}>
      {label}
    </FieldLabel>
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { invalid } }) => (
        <Input
          {...field}
          aria-describedby={invalid ? errorId : undefined}
          aria-invalid={invalid}
          autoComplete="off"
          id={id}
          inputMode="numeric"
          onChange={(event) => {
            filterTypedDays(event);
            field.onChange(event);
          }}
        />
      )}
    />
  </div>
);

interface IPartnerCreditDaysFieldProps {
  control: TPartnerFormControl;
  /** Prefix of the ids of the title, the two boxes and the message. */
  id: string;
  receivable: IPartnerFieldState;
  payable: IPartnerFieldState;
}

/**
 * "Số ngày được nợ mặc định", field 15 of table 4.2: how long the partner may owe us (receivable,
 * account 131) and how long we may owe the partner (payable, account 331). Design 4.2 draws one
 * box at this place; the two boxes share it under one title, as the detail page shows them.
 */
export const PartnerCreditDaysField = ({
  control,
  id,
  receivable,
  payable,
}: IPartnerCreditDaysFieldProps) => {
  const { t } = useTranslation('partner');
  const titleId = `${id}-title`;
  // One message under the pair, of the first box that has one.
  const error = receivable.error ?? payable.error;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <Field aria-labelledby={titleId} data-invalid={receivable.isInvalid || payable.isInvalid}>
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
