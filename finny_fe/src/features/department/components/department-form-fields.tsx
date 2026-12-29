import {
  DEPARTMENT_CODE_MAX_LENGTH,
  DEPARTMENT_NAME_MAX_LENGTH,
  EDepartmentStatus,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Checkbox,
  cn,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectOption,
} from '@mindra-ui';

import { formatDepartmentRef } from '../format';
import styles from './department.module.css';
import { LockedDepartmentFields } from './locked-department-fields';

import type { IDepartment, IDepartmentFormOptions } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TDepartmentErrorsApi } from '../use-department-errors';
import type { TDepartmentFormApi } from '../use-department-form';

interface IDepartmentFormFieldsProps {
  form: TDepartmentFormApi;
  options: IDepartmentFormOptions;
  /** The working company, which the department always belongs to (QT-17 a). */
  companyLabel: string;
  /** The one being edited: not in use, it opens only "Là Bộ phận Nhân sự" (step 4). */
  department?: IDepartment;
  /** The code of a saved department never changes (QT-17 a). */
  isCodeLocked: boolean;
  /** What shows under "Trưởng phòng": the hint, and note 3e once the head is chosen. */
  headNote: ReactNode;
  errorText: TDepartmentErrorsApi['errorText'];
}

/**
 * The fields of FIN-01 Bảng 4.7 in the order of the dialogs (Figma 736:295173, 739:97574), each
 * with the sentence of its refusal (3a to 3d) under it. "Là Bộ phận Nhân sự" (Bảng 4.7 row 6,
 * QT-17 h) comes last, with 3f under it: the wireframe of the BA does not draw the box yet.
 */
export const DepartmentFormFields = ({
  form,
  options,
  companyLabel,
  department,
  isCodeLocked,
  headNote,
  errorText,
}: IDepartmentFormFieldsProps) => {
  const { t } = useTranslation('department');
  const codeError = errorText('code', t('form.code'));
  const nameError = errorText('name', t('form.name'));
  const parentError = errorText('parentId');
  const headError = errorText('headEmployeeId');
  const hrFlagError = errorText('isHrDepartment');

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
        <FieldError>{codeError}</FieldError>
      </Field>
      {department?.status === EDepartmentStatus.Inactive ? (
        <LockedDepartmentFields department={department} />
      ) : (
        <>
          <Field className={styles.wide} data-invalid={Boolean(nameError)}>
            <FieldLabel className={styles.required} htmlFor="department-name">
              {t('form.name')}
            </FieldLabel>
            <Input
              aria-invalid={Boolean(nameError)}
              aria-required="true"
              autoComplete="off"
              id="department-name"
              maxLength={DEPARTMENT_NAME_MAX_LENGTH}
              {...form.register('name')}
            />
            <FieldError>{nameError}</FieldError>
          </Field>
          <Field className={styles.wide} data-invalid={Boolean(parentError)}>
            <FieldLabel htmlFor="department-parent">{t('form.parent')}</FieldLabel>
            <Select
              aria-invalid={Boolean(parentError)}
              className={styles.select}
              id="department-parent"
              {...form.register('parentId')}
            >
              <SelectOption value="" />
              {options.parents.map((parent) => (
                <SelectOption key={parent.id} value={parent.id}>
                  {formatDepartmentRef(parent)}
                </SelectOption>
              ))}
            </Select>
            <FieldError>{parentError}</FieldError>
          </Field>
          <Field className={styles.wide} data-invalid={Boolean(headError)}>
            <FieldLabel htmlFor="department-head">{t('form.head')}</FieldLabel>
            <Select
              aria-invalid={Boolean(headError)}
              className={styles.select}
              id="department-head"
              {...form.register('headEmployeeId')}
            >
              <SelectOption value="">{t('form.headPlaceholder')}</SelectOption>
              {options.heads.map((head) => (
                <SelectOption key={head.employeeId} value={head.employeeId}>
                  {head.name}
                </SelectOption>
              ))}
            </Select>
            <FieldError>{headError}</FieldError>
            {headNote}
          </Field>
        </>
      )}
      <Field className={styles.wide} data-invalid={Boolean(hrFlagError)}>
        <label className={cn(styles.checkboxField, 'mindra-text-sm-regular')}>
          <Checkbox aria-invalid={Boolean(hrFlagError)} {...form.register('isHrDepartment')} />
          {t('form.isHrDepartment')}
        </label>
        <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('form.isHrDepartmentHint')}</p>
        <FieldError>{hrFlagError}</FieldError>
      </Field>
    </div>
  );
};
