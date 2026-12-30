import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, formatVnNumber, LimitedInput } from '@mindra-ui';

import styles from './correction.module.css';

import type { UseFormRegisterReturn } from 'react-hook-form';

interface IReasonFieldProps {
  label: string;
  maxLength: number;
  registration: UseFormRegisterReturn;
  /** The i18n key of the sentence under the box. */
  error: string | undefined;
  isDisabled?: boolean;
  className?: string;
}

/**
 * The reason kept with what is done to a posted entry: required, and cut at its limit when a longer
 * one is pasted (MSG-CHUNG-20). The sentences call it "Lý do" whatever its label (FIN-01 mục 6
 * dòng 8).
 */
export const ReasonField = ({
  label,
  maxLength,
  registration,
  error,
  isDisabled = false,
  className,
}: IReasonFieldProps) => {
  const { t } = useTranslation('journalAmend');
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  const named = { field: t('reason'), max: formatVnNumber(maxLength, 0) };

  return (
    <Field className={className}>
      <FieldLabel className={styles.required} htmlFor={id}>
        {label}
      </FieldLabel>
      <LimitedInput
        aria-required
        aria-describedby={errorId}
        aria-invalid={Boolean(error)}
        autoComplete="off"
        cutNote={t('common:input.cut', named)}
        disabled={isDisabled}
        id={id}
        maxLength={maxLength}
        {...registration}
      />
      <FieldError id={errorId}>{error ? t(error, named) : null}</FieldError>
    </Field>
  );
};
