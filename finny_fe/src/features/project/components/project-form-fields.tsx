import { EProjectStatus, PROJECT_CODE_MAX_LENGTH, PROJECT_NAME_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, Input, LimitedInput } from '@mindra-ui';

import { CodeField } from './code-field';
import { ProjectClosedFields } from './project-closed-fields';
import { ProjectOpenFields } from './project-open-fields';
import styles from './project.module.css';

import type { IProject, IProjectFormOptions, ISaveProjectInput } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { IProjectFormValues } from '../schemas';

interface IProjectFormFieldsProps {
  form: UseFormReturn<IProjectFormValues, unknown, ISaveProjectInput>;
  /** The project edited; `null` adds one. */
  project: IProject | null;
  options: IProjectFormOptions | undefined;
  companyName: string;
  /** The key of the sentence under each field, from the form or the backend. */
  errorOf: (field: keyof IProjectFormValues) => string | undefined;
}

/** Bảng 4.15 in the layout of Figma 681:60177: two columns, the name across both. */
export const ProjectFormFields = ({
  form,
  project,
  options,
  companyName,
  errorOf,
}: IProjectFormFieldsProps) => {
  const { t } = useTranslation('project');
  const isClosed = project?.status === EProjectStatus.Closed;
  const nameError = errorOf('name');

  return (
    <div className={styles.formFields}>
      <Field>
        <FieldLabel className={styles.required} htmlFor="project-company">
          {t('field.company')}
        </FieldLabel>
        <Input readOnly className={styles.readOnly} id="project-company" value={companyName} />
      </Field>
      <CodeField
        error={errorOf('code')}
        id="project-code"
        isLocked={isClosed || project?.isUsed === true}
        label={t('field.code')}
        maxLength={PROJECT_CODE_MAX_LENGTH}
        registration={form.register('code')}
        onPasted={() => {
          void form.trigger('code');
        }}
      />
      <Field className={styles.wide} data-invalid={Boolean(nameError)}>
        <FieldLabel className={styles.required} htmlFor="project-name">
          {t('field.name')}
        </FieldLabel>
        <LimitedInput
          aria-invalid={Boolean(nameError)}
          cutNote={t('error.nameCut')}
          id="project-name"
          maxLength={PROJECT_NAME_MAX_LENGTH}
          {...form.register('name')}
        />
        <FieldError>{nameError}</FieldError>
      </Field>
      {project && isClosed ? (
        <ProjectClosedFields project={project} />
      ) : (
        <ProjectOpenFields errorOf={errorOf} form={form} options={options} project={project} />
      )}
      <Field>
        <FieldLabel className={styles.required} htmlFor="project-status">
          {t('field.status')}
        </FieldLabel>
        <Input
          readOnly
          className={styles.readOnly}
          id="project-status"
          value={t(`status.${project?.status ?? EProjectStatus.InProgress}`)}
        />
        {project ? null : (
          <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('field.statusHint')}</p>
        )}
      </Field>
    </div>
  );
};
