import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, Input, LimitedInput, Select } from '@mindra-ui';

import styles from './company.module.css';

import type { ComponentProps, ReactNode } from 'react';

interface ICompanyFieldProps {
  id: string;
  label: string;
  isRequired?: boolean;
  /** The sentence under the box, already in the user's language. */
  error?: string;
  /** The field takes both columns of the dialog. */
  isWide?: boolean;
}

const renderLabel = ({ id, label, isRequired = false }: ICompanyFieldProps) => (
  <FieldLabel className={cn(isRequired && styles.required)} htmlFor={id}>
    {label}
  </FieldLabel>
);

/**
 * A text box of the company dialogs, its label above and its sentence under it. One with a
 * `maxLength` says when a paste was cut (MSG-CHUNG-20).
 */
export const CompanyTextField = ({
  inputProps: { maxLength, ...inputProps },
  ...field
}: ICompanyFieldProps & { inputProps: ComponentProps<'input'> }) => {
  const { t } = useTranslation('common');
  const box = {
    'aria-invalid': Boolean(field.error),
    'aria-required': field.isRequired,
    autoComplete: 'off',
    className: cn(inputProps.readOnly && styles.readOnly),
    id: field.id,
    ...inputProps,
  };

  return (
    <Field className={cn(field.isWide && styles.wide)} data-invalid={Boolean(field.error)}>
      {renderLabel(field)}
      {maxLength === undefined ? (
        <Input {...box} />
      ) : (
        <LimitedInput
          {...box}
          cutNote={t('input.cut', { field: field.label, max: maxLength })}
          maxLength={maxLength}
        />
      )}
      <FieldError>{field.error}</FieldError>
    </Field>
  );
};

/** A select of the company dialogs, its label above and its sentence under it. */
export const CompanySelectField = ({
  selectProps,
  children,
  ...field
}: ICompanyFieldProps & { selectProps: ComponentProps<'select'>; children: ReactNode }) => (
  <Field className={cn(field.isWide && styles.wide)} data-invalid={Boolean(field.error)}>
    {renderLabel(field)}
    <Select
      aria-invalid={Boolean(field.error)}
      aria-required={field.isRequired}
      className={styles.select}
      id={field.id}
      {...selectProps}
    >
      {children}
    </Select>
    <FieldError>{field.error}</FieldError>
  </Field>
);
