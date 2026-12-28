import { useController } from 'react-hook-form';

import { cn, Field, FieldError, FieldLabel, NumberInput } from '@mindra-ui';

import styles from './cash-source.module.css';

import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import type { ICashSourceFormValues } from '../schemas';

/** Amounts are kept with at most two decimals (the DTO of the backend). */
const AMOUNT_FRACTION_DIGITS = 2;

interface ICashSourceAmountFieldProps {
  form: UseFormReturn<ICashSourceFormValues>;
  name: 'maxCashBalance' | 'minBalance';
  id: string;
  label: string;
  isRequired: boolean;
  isReadOnly: boolean;
  hint?: ReactNode;
  errorText: string | undefined;
}

/**
 * "Mức tồn quỹ tối đa" or "Số dư tối thiểu" (Bảng 4.16 rows 11, 12). A minus sign is taken, for 3d to refuse the
 * amount rather than have the sign dropped in silence.
 */
export const CashSourceAmountField = ({
  form,
  name,
  id,
  label,
  isRequired,
  isReadOnly,
  hint,
  errorText,
}: ICashSourceAmountFieldProps) => {
  const {
    field: { ref, value, onChange, onBlur },
  } = useController({ control: form.control, name });

  return (
    <Field data-invalid={Boolean(errorText)}>
      <FieldLabel className={cn(isRequired && styles.required)} htmlFor={id}>
        {label}
      </FieldLabel>
      <NumberInput
        ref={ref}
        allowNegative
        aria-invalid={Boolean(errorText)}
        className={cn(isReadOnly && styles.readOnly)}
        fractionDigits={AMOUNT_FRACTION_DIGITS}
        id={id}
        onBlur={onBlur}
        onValueChange={onChange}
        readOnly={isReadOnly}
        value={value}
      />
      {hint ? <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{hint}</p> : null}
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};
