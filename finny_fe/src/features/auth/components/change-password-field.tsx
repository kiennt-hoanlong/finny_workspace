import { Field, FieldError, FieldLabel } from '@mindra-ui';

import styles from './login-form.module.css';
import { PasswordInput } from './password-input';

import type { ComponentProps } from 'react';

interface IChangePasswordFieldProps extends Omit<ComponentProps<'input'>, 'type'> {
  id: string;
  maxLength: number;
  label: string;
  isInvalid: boolean;
  /** Shown under the field, in place of the hint. */
  errorText?: string;
  hint?: string;
}

export const ChangePasswordField = ({
  id,
  label,
  isInvalid,
  errorText,
  hint,
  ...input
}: IChangePasswordFieldProps) => (
  <Field data-invalid={isInvalid}>
    <FieldLabel className={styles.required} htmlFor={id}>
      {label}
    </FieldLabel>
    <PasswordInput aria-invalid={isInvalid} fieldName={label} id={id} {...input} />
    {hint && !errorText ? <p className={styles.hint}>{hint}</p> : null}
    <FieldError className={styles.error}>{errorText}</FieldError>
  </Field>
);
