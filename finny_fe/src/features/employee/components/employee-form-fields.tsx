import { EApiErrorCode, FINNY_ADOPTION_DATE } from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  cn,
  Field,
  FieldError,
  FieldLabel,
  formatIsoAsVnDate,
  Select,
  SelectOption,
} from '@mindra-ui';

import { composeManagerChoices, composeUserChoices } from '../form-choices';
import { EmployeeDateField } from './employee-date-field';
import { EmployeePhoneField } from './employee-phone-field';
import { EmployeeTextField } from './employee-text-field';
import styles from './employee.module.css';
import { PersonalNumberField } from './personal-number-field';

import type { IEmployeeDetail, IEmployeeFormOptions } from '@finny/shared';

import type { IFieldMessage } from '../format';
import type { TEmployeeForm, TEmployeeFormValues } from '../schemas';

/** The label of each field a sentence of the backend names; the rest are named by themselves. */
const FIELD_LABEL_KEYS: Readonly<Record<string, string>> = {
  userId: 'form.user',
  departmentId: 'form.department',
  managerId: 'form.manager',
};

/** 5i and 5m name a day, the others a code or a name. */
const DAY_SENTENCES: ReadonlySet<string> = new Set([
  `error.${EApiErrorCode.EmployeeLinkHasResignation}`,
  `error.${EApiErrorCode.HireAfterResignation}`,
]);

const NUMBER_FIELDS = ['citizenId', 'personalTaxCode', 'socialInsuranceNo'] as const;

interface IEmployeeFormFieldsProps {
  form: TEmployeeForm;
  options: IEmployeeFormOptions;
  messages: IFieldMessage[];
  /** The record edited. */
  employee: IEmployeeDetail | undefined;
  companyName: string;
}

/**
 * The fields of Bảng 4.8 in the layout of Figma 739:101504; the fields Figma leaves out (account,
 * manager, tax code, social insurance) follow the record page 736:295904 (story question 4). A
 * prior leaver has a last working day in place of the account (QT-43.8). Each sentence of the backend
 * shows under its field.
 */
export const EmployeeFormFields = ({
  form,
  options,
  messages,
  employee,
  companyName,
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
      mention: (DAY_SENTENCES.has(found.key)
        ? found.mentions.map(formatIsoAsVnDate)
        : found.mentions
      ).join(', '),
      code,
      company,
      adoptionDate,
    });
  };
  const users = composeUserChoices(options, employee);
  // QT-21 l: a linked record takes its name from the account, shown at once.
  const handleUserChange = (event: { target: { value: string } }): void => {
    const user = users.find(({ id }) => id === event.target.value);
    if (user) form.setValue('fullName', user.name);
  };
  const select = (
    field: 'userId' | 'departmentId' | 'managerId',
    labelKey: string,
    items: { id: string; label: string }[],
    { none, notes = [] }: { none?: string; notes?: string[] } = {},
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
        {notes.map((note) => (
          <p key={note} className={cn(styles.note, 'mindra-text-xs-regular')}>
            {note}
          </p>
        ))}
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
      <EmployeeTextField
        error={errorOf('code')}
        field="code"
        form={form}
        isCode={isPriorLeaver || employee !== undefined}
      />
      <EmployeeTextField
        error={errorOf('fullName')}
        field="fullName"
        form={form}
        placeholder={isLinked ? t('form.fullNameFromUser') : t('form.fullNamePlaceholder')}
        readOnly={isLinked}
      />
      {isPriorLeaver
        ? null
        : select(
            'userId',
            'form.user',
            users.map(({ id, name, email }) => ({ id, label: `${name} · ${email}` })),
            { none: t('form.userNone') },
          )}
      {employee ? <EmployeePhoneField employee={employee} form={form} /> : null}
      {select(
        'departmentId',
        'form.department',
        options.departments.map(({ id, code, name }) => ({ id, label: `${code} · ${name}` })),
        {
          notes: [
            ...(employee ? [t('form.departmentNote')] : []),
            ...(options.departments.length === 0
              ? [t('noDepartment', { company: companyName })]
              : []),
          ],
        },
      )}
      <EmployeeTextField error={errorOf('jobTitle')} field="jobTitle" form={form} />
      {select(
        'managerId',
        'form.manager',
        composeManagerChoices(options, employee).map(({ id, code, name }) => ({
          id,
          label: `${code} ${name}`,
        })),
        { none: t('form.managerNone') },
      )}
      {NUMBER_FIELDS.map((field) => (
        <PersonalNumberField
          key={field}
          employee={employee}
          error={errorOf(field)}
          field={field}
          form={form}
        />
      ))}
      {date('hireDate')}
      {isPriorLeaver ? date('resignationDate') : null}
    </div>
  );
};
