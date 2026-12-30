import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, formatVnNumber, Input, LimitedInput } from '@mindra-ui';

import styles from './partner-form.module.css';

import type { ComponentProps, ReactNode } from 'react';

type TPartnerTextFieldProps = Omit<ComponentProps<typeof Input>, 'id'> & {
  /** Id of the text box; the ids of its hint and of its error start with it. */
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
  /** Put on the right of the box, e.g. "Hiện" of a masked number. */
  suffix?: ReactNode;
};

/**
 * One text box of the partner form (design 4.2) and of the dialogs of FIN-03: label, box, hint,
 * then the error. A box with a `maxLength` says when a paste was cut (MSG-CHUNG-20).
 */
export const PartnerTextField = ({
  id,
  label,
  isRequired = false,
  hint,
  error,
  isInvalid = Boolean(error),
  fieldClassName,
  suffix,
  maxLength,
  'aria-describedby': describedBy,
  ...inputProps
}: TPartnerTextFieldProps) => {
  const { t } = useTranslation('common');
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const boxProps = {
    'aria-describedby': cn(describedBy, hint && hintId, error && errorId) || undefined,
    'aria-invalid': isInvalid,
    'aria-required': isRequired,
    id,
    ...inputProps,
  };

  return (
    <Field className={fieldClassName} data-invalid={isInvalid}>
      <FieldLabel className={cn(isRequired && styles.required)} htmlFor={id}>
        {label}
      </FieldLabel>
      {maxLength === undefined ? (
        <div className={styles.box}>
          <Input {...boxProps} />
          {suffix}
        </div>
      ) : (
        <LimitedInput
          cutNote={t('input.cut', { field: label, max: formatVnNumber(maxLength, 0) })}
          maxLength={maxLength}
          suffix={suffix}
          {...boxProps}
        />
      )}
      {hint ? (
        <p className={cn(styles.hint, 'mindra-text-xs-regular')} id={hintId}>
          {hint}
        </p>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
};
