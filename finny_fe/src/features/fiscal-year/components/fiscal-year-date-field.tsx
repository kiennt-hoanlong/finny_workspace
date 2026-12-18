import { useTranslation } from 'react-i18next';

import { cn, DateInput, Field, FieldError, FieldLabel, formatIsoAsVnDate, Input } from '@mindra-ui';

import styles from './fiscal-year.module.css';

interface IFiscalYearDateFieldProps {
  id: string;
  label: string;
  /** ISO day, or `null` while empty. */
  value: string | null;
  isRequired?: boolean;
  /** Shown, never changed: a rule locks the date (QT-15 c, an issue date already filled). */
  isReadOnly?: boolean;
  errorText: string | null;
  hint?: string | null;
  placeholder?: string;
  onChange: (value: string | null) => void;
  /** The box is left, with whatever it holds then. */
  onBlur?: () => void;
}

/** A date of Bảng 4.3, typed as dd/mm/yyyy; its sentence, or its hint, under the box. */
export const FiscalYearDateField = ({
  id,
  label,
  value,
  isRequired = false,
  isReadOnly = false,
  errorText,
  hint = null,
  placeholder,
  onChange,
  onBlur,
}: IFiscalYearDateFieldProps) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <Field data-invalid={Boolean(errorText)}>
      <FieldLabel className={cn(isRequired && styles.required)} htmlFor={id}>
        {label}
      </FieldLabel>
      {isReadOnly ? (
        <Input
          readOnly
          className={styles.readOnly}
          id={id}
          value={value ? formatIsoAsVnDate(value) : ''}
        />
      ) : (
        <DateInput
          id={id}
          onBlur={onBlur}
          onValueChange={onChange}
          pickerLabel={t('action.pickDate')}
          placeholder={placeholder}
          value={value}
          // Left out when there is no sentence: the box marks a date it cannot read by itself.
          {...(errorText ? { 'aria-invalid': true } : {})}
        />
      )}
      {hint && !errorText ? (
        <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{hint}</p>
      ) : null}
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};
