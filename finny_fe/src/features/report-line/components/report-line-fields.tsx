import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { SharedAccountLookup } from '@/features/account';
import { cn, Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import styles from './report-line.module.css';

import type { TReportLineFieldErrors, TReportLineForm } from '../use-report-line-form';

interface IReportLineAccountFieldProps {
  form: TReportLineForm;
  name: 'accountId' | 'contraAccountId';
  /** The account the row to edit holds. */
  keptId: string | null;
  errors: TReportLineFieldErrors;
  onChoose?: (id: string) => void;
}

/** "Tài khoản", "Tài khoản đối ứng" (Bảng 4.5 dòng 2, 4): shared accounts in use, at any level. */
export const ReportLineAccountField = ({
  form,
  name,
  keptId,
  errors,
  onChoose,
}: IReportLineAccountFieldProps) => {
  const { t } = useTranslation('reportLine');
  const {
    field: { ref, value, onBlur, onChange },
  } = useController({ control: form.control, name });
  const id = `report-line-${name}`;
  const isRequired = name === 'accountId';
  const errorText = errors.errorOf(name);

  return (
    <Field className={styles.wide} data-invalid={errors.isInvalid(name)}>
      <FieldLabel className={cn(isRequired && styles.required)} htmlFor={id}>
        {t(isRequired ? 'field.account' : 'field.contraAccount')}
      </FieldLabel>
      <SharedAccountLookup
        ref={ref}
        aria-invalid={errors.isInvalid(name)}
        id={id}
        keptId={keptId}
        name={name}
        onBlur={onBlur}
        onChoose={onChoose ?? onChange}
        value={value}
      />
      {errorText ? <FieldError>{errorText}</FieldError> : null}
      {isRequired ? (
        <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('field.accountHint')}</p>
      ) : null}
    </Field>
  );
};

interface IReportLineSelectFieldProps {
  form: TReportLineForm;
  name: 'method' | 'sign' | 'term';
  options: { value: string; label: string }[];
  errors: TReportLineFieldErrors;
  hint?: string | null;
  className?: string;
  onChoose?: (value: string) => void;
}

/** A required select of Bảng 4.5, nothing chosen to start with. */
export const ReportLineSelectField = ({
  form,
  name,
  options,
  errors,
  hint,
  className,
  onChoose,
}: IReportLineSelectFieldProps) => {
  const { t } = useTranslation('reportLine');
  const id = `report-line-${name}`;
  const field = form.register(name);
  const errorText = errors.errorOf(name);

  return (
    <Field className={className} data-invalid={errors.isInvalid(name)}>
      <FieldLabel className={styles.required} htmlFor={id}>
        {t(`field.${name}`)}
      </FieldLabel>
      <Select
        aria-invalid={errors.isInvalid(name)}
        id={id}
        {...field}
        onChange={(event) => {
          void field.onChange(event);
          onChoose?.(event.target.value);
        }}
      >
        <SelectOption value="">{t(`field.${name}Placeholder`)}</SelectOption>
        {options.map(({ value, label }) => (
          <SelectOption key={value} value={value}>
            {label}
          </SelectOption>
        ))}
      </Select>
      {errorText ? <FieldError>{errorText}</FieldError> : null}
      {hint ? <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{hint}</p> : null}
    </Field>
  );
};
