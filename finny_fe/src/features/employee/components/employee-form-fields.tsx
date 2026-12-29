import {
  EMPLOYEE_CODE_MAX_LENGTH,
  EMPLOYEE_CODE_PATTERN,
  EMPLOYEE_JOB_TITLE_MAX_LENGTH,
  EMPLOYEE_NAME_MAX_LENGTH,
  FINNY_ADOPTION_DATE,
} from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { filterTypedCode } from '@/lib';
import {
  Field,
  FieldError,
  FieldLabel,
  formatIsoAsVnDate,
  Input,
  Select,
  SelectOption,
} from '@mindra-ui';

import { EmployeeDateField } from './employee-date-field';
import { EmployeePhoneField } from './employee-phone-field';
import styles from './employee.module.css';

import type { IEmployeeDetail, IEmployeeFormOptions } from '@finny/shared';
import type { ChangeEvent } from 'react';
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
  /** The record edited: its code is read-only. */
  employee: IEmployeeDetail | undefined;
}

/**
 * The fields of Bảng 4.8 in the layout of Figma 739:101504; the fields Figma leaves out (account,
 * manager, tax code, social insurance) follow the record page 736:295904 (story question 4). A
 * prior leaver has a last working day in place of the account (QT-43.8), and a code box that takes
 * only the characters of a code (mục 6 dòng 22 c). Each sentence of the backend shows under its field.
 */
export const EmployeeFormFields = ({
  form,
  options,
  messages,
  employee,
}: IEmployeeFormFieldsProps) => {
  const { t } = useTranslation('employee');
  const isLinked = Boolean(useWatch({ control: form.control, name: 'userId' }));
  const isPriorLeaver = useWatch({ control: form.control, name: 'isPriorLeaver' });
  const { errors } = form.formState;
  const errorOf = (field: keyof TEmployeeFormValues): string | null => {
    const label = t(FIELD_LABEL_KEYS[field] ?? `form.${field}`);
    // 5l names the day the group started to use Finny.
    const adoptionDate = formatIsoAsVnDate(FINNY_ADOPTION_DATE);
    // What stopped the form itself; MSG-CHUNG-16 names the box as `field`.
    const own = errors[field]?.message;
    // 5i names the resignation date of the record.
    const mention = formatIsoAsVnDate(employee?.resignationDate ?? '');
    if (own) return t(own, { label, field: label, adoptionDate, mention });
    const found = messages.find((message) => message.field === field);
    if (!found) return null;
    // 5b names the code and the company.
    const [code, company] = found.mentions;
    return t(found.key, {
      label,
      mention: found.mentions.join(', '),
      code,
      company,
      adoptionDate,
    });
  };
  const text = (
    field: TTextField,
    maxLength: number,
    extra: { readOnly?: boolean; placeholder?: string } = {},
  ) => {
    const error = errorOf(field);
    const registered = form.register(field);
    const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
      if (field === 'code' && isPriorLeaver) filterTypedCode(event, EMPLOYEE_CODE_PATTERN);
      void registered.onChange(event);
    };
    return (
      <Field>
        <FieldLabel htmlFor={`employee-${field}`}>{t(`form.${field}`)}</FieldLabel>
        <Input
          aria-invalid={error ? true : undefined}
          id={`employee-${field}`}
          maxLength={maxLength}
          {...extra}
          {...registered}
          onChange={handleChange}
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
  const date = (name: 'hireDate' | 'resignationDate') => (
    <EmployeeDateField
      control={form.control}
      error={errorOf(name)}
      label={t(`form.${name}`)}
      name={name}
    />
  );

  return (
    <div className={styles.fieldGrid}>
      {text('code', EMPLOYEE_CODE_MAX_LENGTH, { readOnly: employee !== undefined })}
      {text('fullName', EMPLOYEE_NAME_MAX_LENGTH, {
        readOnly: isLinked,
        placeholder: isLinked ? t('form.fullNameFromUser') : t('form.fullNamePlaceholder'),
      })}
      {isPriorLeaver
        ? null
        : select(
            'userId',
            'form.user',
            options.users.map(({ id, name, email }) => ({ id, label: `${name} · ${email}` })),
            t('form.userNone'),
          )}
      {employee ? <EmployeePhoneField employee={employee} form={form} /> : null}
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
      {date('hireDate')}
      {isPriorLeaver ? date('resignationDate') : null}
    </div>
  );
};
