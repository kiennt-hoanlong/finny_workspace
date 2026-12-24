import { cn, Field, FieldError, FieldLabel } from '@mindra-ui';

import styles from './cash-flow-mapping.module.css';

import type { ReactNode } from 'react';

interface ICashFlowMappingFieldProps {
  id: string;
  label: string;
  isRequired?: boolean;
  isInvalid?: boolean;
  errorText?: string | null;
  hint?: string;
  children: ReactNode;
}

/** The label, the control and the sentence under it, for the form and for "Thử tra". */
export const CashFlowMappingField = ({
  id,
  label,
  isRequired = false,
  isInvalid = false,
  errorText,
  hint,
  children,
}: ICashFlowMappingFieldProps) => (
  <Field data-invalid={isInvalid}>
    <FieldLabel className={cn(isRequired && styles.required)} htmlFor={id}>
      {label}
    </FieldLabel>
    {children}
    {errorText ? <FieldError>{errorText}</FieldError> : null}
    {hint ? <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{hint}</p> : null}
  </Field>
);
