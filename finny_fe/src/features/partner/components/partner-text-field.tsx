import { cn, Field, FieldError, FieldLabel, Input } from '@mindra-ui';

import styles from './partner-form.module.css';

import type { ComponentProps } from 'react';

type TPartnerTextFieldProps = Omit<ComponentProps<typeof Input>, 'id'> & {
  /** Id of the text box, which the label and the hint point at. */
  id: string;
  label: string;
  isRequired?: boolean;
  hint?: string;
  /** Translated message of what is wrong with the value. */
  error?: string;
  /** Marks a wrong value whose message is not shown: another box tells its own first. */
  isInvalid?: boolean;
  /** Class of the field as a whole, e.g. its place in the grid. */
  fieldClassName?: string;
};

/** One text box of the partner form (design 4.2): label, box, hint, then the error. */
export const PartnerTextField = ({
  id,
  label,
  isRequired = false,
  hint,
  error,
  isInvalid = Boolean(error),
  fieldClassName,
  ...inputProps
}: TPartnerTextFieldProps) => {
  const hintId = `${id}-hint`;

  return (
    <Field className={fieldClassName} data-invalid={isInvalid}>
      <FieldLabel className={cn(isRequired && styles.required)} htmlFor={id}>
        {label}
      </FieldLabel>
      <Input
        aria-describedby={hint ? hintId : undefined}
        aria-invalid={isInvalid}
        aria-required={isRequired}
        id={id}
        {...inputProps}
      />
      {hint ? (
        <p className={cn(styles.hint, 'mindra-text-xs-regular')} id={hintId}>
          {hint}
        </p>
      ) : null}
      <FieldError>{error}</FieldError>
    </Field>
  );
};
