import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { DateInput, Field, FieldError, FieldLabel } from '@mindra-ui';

import type { Control } from 'react-hook-form';

import type { TEmployeeFormInput, TEmployeeFormValues } from '../schemas';

interface IEmployeeDateFieldProps {
  control: Control<TEmployeeFormValues, unknown, TEmployeeFormInput>;
  name: 'hireDate' | 'resignationDate';
  label: string;
  error: string | null;
}

/** A date of the record form; nothing chosen is `''`, a text that is no day stays as typed. */
export const EmployeeDateField = ({ control, name, label, error }: IEmployeeDateFieldProps) => {
  const { t } = useTranslation('employee');
  const id = `employee-${name}`;
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <DateInput
            aria-invalid={error ? true : undefined}
            id={id}
            onValueChange={(value) => field.onChange(value ?? '')}
            pickerLabel={t('pickDate')}
            value={field.value || null}
          />
        )}
      />
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
};
