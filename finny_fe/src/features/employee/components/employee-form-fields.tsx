import {
  EMPLOYEE_CODE_MAX_LENGTH,
  EMPLOYEE_JOB_TITLE_MAX_LENGTH,
  EMPLOYEE_NAME_MAX_LENGTH,
} from '@finny/shared';
import { Controller, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { DateInput, Field, FieldError, FieldLabel, Input, Select, SelectOption } from '@mindra-ui';

import styles from './employee.module.css';

import type { IEmployeeFormOptions } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { IFieldMessage } from '../format';
import type { TEmployeeFormInput, TEmployeeFormValues } from '../schemas';

/** The label of each field a sentence of the backend names; the rest are named by themselves. */
const FIELD_LABEL_KEYS: Readonly<Record<string, string>> = {
  userId: 'form.user',
  departmentId: 'form.department',
  managerId: 'form.manager',
};

type TTextField =
  'code' | 'fullName' | 'jobTitle' | 'citizenId' | 'personalTaxCode' | 'socialInsuranceNo';

interface IEmployeeFormFieldsProps {
  form: UseFormReturn<TEmployeeFormValues, unknown, TEmployeeFormInput>;
  options: IEmployeeFormOptions;
  messages: IFieldMessage[];
  isCodeLocked: boolean;
}

/**
 * The fields of Bảng 4.8 in the layout of Figma 739:101504; the fields Figma leaves out (account,
 * manager, tax code, social insurance) follow the record page 736:295904 (story question 4). Each
 * sentence of the backend shows under its field.
 */
export const EmployeeFormFields = ({
  form,
  options,
  messages,
  isCodeLocked,
}: IEmployeeFormFieldsProps) => {
  const { t } = useTranslation('employee');
  const isLinked = Boolean(useWatch({ control: form.control, name: 'userId' }));
  const errorOf = (field: string): string | null => {
    const found = messages.find((message) => message.field === field);
    const label = t(FIELD_LABEL_KEYS[field] ?? `form.${field}`);
    return found ? t(found.key, { label, mention: found.mentions.join(', ') }) : null;
  };
  const text = (
    field: TTextField,
    maxLength: number,
    extra: { readOnly?: boolean; placeholder?: string } = {},
  ) => {
    const error = errorOf(field);
    return (
      <Field>
        <FieldLabel htmlFor={`employee-${field}`}>{t(`form.${field}`)}</FieldLabel>
        <Input
          aria-invalid={error ? true : undefined}
          id={`employee-${field}`}
          maxLength={maxLength}
          {...extra}
          {...form.register(field)}
        />
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
    );
  };
  // QT-21 l: a linked record takes its name from the account, shown at once.
  const handleUserChange = (event: { target: { value: string } }): void => {
    const user = options.users.find(({ id }) => id === event.target.value);
    if (user) form.setValue('fullName', user.name);
  };
  const select = (
    field: 'userId' | 'departmentId' | 'managerId',
    labelKey: string,
    items: { id: string; label: string }[],
    none?: string,
  ) => {
    const error = errorOf(field);
    return (
      <Field>
        <FieldLabel htmlFor={`employee-${field}`}>{t(labelKey)}</FieldLabel>
        <Select
          aria-invalid={error ? true : undefined}
          id={`employee-${field}`}
          {...form.register(field, { onChange: field === 'userId' ? handleUserChange : undefined })}
        >
          {none === undefined ? null : <SelectOption value="">{none}</SelectOption>}
          {items.map(({ id, label }) => (
            <SelectOption key={id} value={id}>
              {label}
            </SelectOption>
          ))}
        </Select>
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
    );
  };
  const hireDateError = errorOf('hireDate');

  return (
    <div className={styles.fieldGrid}>
      {text('code', EMPLOYEE_CODE_MAX_LENGTH, { readOnly: isCodeLocked })}
      {text('fullName', EMPLOYEE_NAME_MAX_LENGTH, {
        readOnly: isLinked,
        placeholder: isLinked ? t('form.fullNameFromUser') : t('form.fullNamePlaceholder'),
      })}
      {select(
        'userId',
        'form.user',
        options.users.map(({ id, name, email }) => ({ id, label: `${name} · ${email}` })),
        t('form.userNone'),
      )}
      {select(
        'departmentId',
        'form.department',
        options.departments.map(({ id, code, name }) => ({ id, label: `${code} · ${name}` })),
      )}
      {text('jobTitle', EMPLOYEE_JOB_TITLE_MAX_LENGTH)}
      {select(
        'managerId',
        'form.manager',
        options.managers.map(({ id, code, name }) => ({ id, label: `${code} ${name}` })),
        t('form.managerNone'),
      )}
      {text('citizenId', 20)}
      {text('personalTaxCode', 20)}
      {text('socialInsuranceNo', 20)}
      <Field>
        <FieldLabel htmlFor="employee-hireDate">{t('form.hireDate')}</FieldLabel>
        <Controller
          control={form.control}
          name="hireDate"
          render={({ field }) => (
            <DateInput
              aria-invalid={hireDateError ? true : undefined}
              id="employee-hireDate"
              onValueChange={(value) => field.onChange(value ?? '')}
              pickerLabel={t('pickDate')}
              value={field.value || null}
            />
          )}
        />
        {hireDateError ? <FieldError>{hireDateError}</FieldError> : null}
      </Field>
    </div>
  );
};
