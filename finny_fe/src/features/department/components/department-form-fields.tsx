import { DEPARTMENT_CODE_MAX_LENGTH, DEPARTMENT_NAME_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, Input, Select, SelectOption } from '@mindra-ui';

import { formatDepartmentRef } from '../format';
import styles from './department.module.css';

import type { IDepartmentFormOptions } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TDepartmentFormApi } from '../use-department-form';

interface IDepartmentFormFieldsProps {
  form: TDepartmentFormApi;
  options: IDepartmentFormOptions;
  /** The working company, which the department always belongs to (QT-17 a). */
  companyLabel: string;
  /** The code of a saved department never changes (QT-17 a). */
  isCodeLocked: boolean;
  /** What shows under "Trưởng phòng": the hint of the add dialog, note 3e of the edit one. */
  headNote: ReactNode;
}

/**
 * The fields of FIN-01 Bảng 4.7 in the order of the dialogs (Figma 736:295173, 739:97574). The
 * only sentence under a field is 3b, which the dialog sets on the form.
 */
export const DepartmentFormFields = ({
  form,
  options,
  companyLabel,
  isCodeLocked,
  headNote,
}: IDepartmentFormFieldsProps) => {
  const { t } = useTranslation('department');
  const codeError = form.formState.errors.code?.message;

  return (
    <div className={styles.formFields}>
      <Field>
        <FieldLabel className={styles.required} htmlFor="department-company">
          {t('form.company')}
        </FieldLabel>
        <Input readOnly className={styles.readOnly} id="department-company" value={companyLabel} />
      </Field>
      <Field data-invalid={Boolean(codeError)}>
        <FieldLabel className={styles.required} htmlFor="department-code">
          {t('form.code')}
        </FieldLabel>
        <Input
          aria-invalid={Boolean(codeError)}
          aria-required="true"
          autoComplete="off"
          className={cn(isCodeLocked && styles.readOnly)}
          id="department-code"
          maxLength={DEPARTMENT_CODE_MAX_LENGTH}
          readOnly={isCodeLocked}
          {...form.register('code')}
        />
        <FieldError>{codeError ? t(codeError) : null}</FieldError>
      </Field>
      <Field className={styles.wide}>
        <FieldLabel className={styles.required} htmlFor="department-name">
          {t('form.name')}
        </FieldLabel>
        <Input
          aria-required="true"
          autoComplete="off"
          id="department-name"
          maxLength={DEPARTMENT_NAME_MAX_LENGTH}
          {...form.register('name')}
        />
      </Field>
      <Field className={styles.wide}>
        <FieldLabel htmlFor="department-parent">{t('form.parent')}</FieldLabel>
        <Select className={styles.select} id="department-parent" {...form.register('parentId')}>
          <SelectOption value="" />
          {options.parents.map((parent) => (
            <SelectOption key={parent.id} value={parent.id}>
              {formatDepartmentRef(parent)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.wide}>
        <FieldLabel htmlFor="department-head">{t('form.head')}</FieldLabel>
        <Select className={styles.select} id="department-head" {...form.register('headEmployeeId')}>
          <SelectOption value="">{t('form.headPlaceholder')}</SelectOption>
          {options.heads.map((head) => (
            <SelectOption key={head.employeeId} value={head.employeeId}>
              {head.name}
            </SelectOption>
          ))}
        </Select>
        {headNote}
      </Field>
    </div>
  );
};
