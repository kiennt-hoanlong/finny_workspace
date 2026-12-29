import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { cn, DateInput, Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { withKept } from '../project-view';
import styles from './project.module.css';

import type { IProject, IProjectFormOptions, ISaveProjectInput } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { IProjectFormValues } from '../schemas';

interface IProjectOpenFieldsProps {
  form: UseFormReturn<IProjectFormValues, unknown, ISaveProjectInput>;
  /** The project edited; `null` adds one. */
  project: IProject | null;
  options: IProjectFormOptions | undefined;
  errorOf: (field: keyof IProjectFormValues) => string | undefined;
}

/** Bảng 4.15 dòng 4 to 7: what only a project in progress may change. */
export const ProjectOpenFields = ({ form, project, options, errorOf }: IProjectOpenFieldsProps) => {
  const { t } = useTranslation('project');
  const customers = withKept(options?.customers ?? [], project?.customer ?? null);
  const managers = withKept(options?.managers ?? [], project?.manager ?? null);
  const startError = errorOf('startDate');
  const endError = errorOf('endDate');

  return (
    <>
      <Field data-invalid={Boolean(errorOf('customerPartnerId'))}>
        <FieldLabel htmlFor="project-customer">{t('field.customer')}</FieldLabel>
        <Select
          aria-invalid={Boolean(errorOf('customerPartnerId'))}
          className={styles.select}
          id="project-customer"
          {...form.register('customerPartnerId')}
        >
          <SelectOption value="">{t('field.none')}</SelectOption>
          {customers.map((customer) => (
            <SelectOption key={customer.id} value={customer.id}>
              {customer.name}
            </SelectOption>
          ))}
        </Select>
        <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('field.customerHint')}</p>
        <FieldError>{errorOf('customerPartnerId')}</FieldError>
      </Field>
      <Field data-invalid={Boolean(errorOf('managerUserId'))}>
        <FieldLabel htmlFor="project-manager">{t('field.manager')}</FieldLabel>
        <Select
          aria-invalid={Boolean(errorOf('managerUserId'))}
          className={styles.select}
          id="project-manager"
          {...form.register('managerUserId')}
        >
          <SelectOption value="">{t('field.none')}</SelectOption>
          {managers.map((manager) => (
            <SelectOption key={manager.id} value={manager.id}>
              {manager.isResigned
                ? t('format.resigned', { name: manager.fullName })
                : manager.fullName}
            </SelectOption>
          ))}
        </Select>
        <FieldError>{errorOf('managerUserId')}</FieldError>
      </Field>
      <Field data-invalid={Boolean(startError)}>
        <FieldLabel htmlFor="project-start">{t('field.startDate')}</FieldLabel>
        <Controller
          control={form.control}
          name="startDate"
          render={({ field }) => (
            <DateInput
              aria-invalid={Boolean(startError)}
              id="project-start"
              onValueChange={field.onChange}
              pickerLabel={t('field.pickStartDate')}
              value={field.value}
            />
          )}
        />
        <FieldError>{startError}</FieldError>
      </Field>
      <Field data-invalid={Boolean(endError)}>
        <FieldLabel htmlFor="project-end">{t('field.endDate')}</FieldLabel>
        <Controller
          control={form.control}
          name="endDate"
          render={({ field }) => (
            <DateInput
              aria-invalid={Boolean(endError)}
              id="project-end"
              onValueChange={field.onChange}
              pickerLabel={t('field.pickEndDate')}
              value={field.value}
            />
          )}
        />
        <FieldError>{endError}</FieldError>
      </Field>
    </>
  );
};
