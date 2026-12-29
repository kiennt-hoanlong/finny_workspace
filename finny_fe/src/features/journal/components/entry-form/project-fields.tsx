import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Field, FieldLabel } from '@mindra-ui';

import { CatalogLookup } from './catalog-lookups';
import formStyles from './entry-form.module.css';

import type { ICodedRef } from '@finny/shared';

import type { TEntrySideFormValues } from '../../form-schemas';
import type { IProjectOption } from './use-line-catalogs';

type TProjectValues = Pick<TEntrySideFormValues, 'project' | 'projectItem'>;

interface IProjectFieldsProps {
  values: TProjectValues;
  projects: IProjectOption[];
  onChange: (patch: Partial<TProjectValues>) => void;
}

/**
 * Field 7 of a line whose expense item is "Chi phí cho dự án": "Dự án", then "Hạng mục con" once
 * there is a project. A sub-item is of one project, so it goes with another one.
 */
export const ProjectFields = ({ values, projects, onChange }: IProjectFieldsProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const { project, projectItem } = values;
  const subItems = projects.find(({ value }) => value === project?.id)?.subItems ?? [];

  const changeProject = (next: ICodedRef | null): void => {
    if (next?.id !== project?.id) onChange({ project: next, projectItem: null });
  };

  return (
    <>
      <Field>
        <FieldLabel className={formStyles.required} htmlFor={`${id}-project`}>
          {t('entryForm.lines.project')}
        </FieldLabel>
        <CatalogLookup
          id={`${id}-project`}
          label={t('entryForm.lines.project')}
          onChange={changeProject}
          options={projects}
          value={project}
        />
      </Field>
      {project ? (
        <Field>
          <FieldLabel htmlFor={`${id}-item`}>{t('entryForm.lines.projectItem')}</FieldLabel>
          <CatalogLookup
            id={`${id}-item`}
            label={t('entryForm.lines.projectItem')}
            onChange={(next) => onChange({ projectItem: next })}
            options={subItems}
            value={projectItem}
          />
        </Field>
      ) : null}
    </>
  );
};
