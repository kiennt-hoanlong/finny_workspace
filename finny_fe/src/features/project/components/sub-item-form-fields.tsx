import {
  EProjectStatus,
  PROJECT_SUB_ITEM_CODE_MAX_LENGTH,
  PROJECT_SUB_ITEM_NAME_MAX_LENGTH,
} from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, LimitedInput, Select, SelectOption } from '@mindra-ui';

import { withKept } from '../project-view';
import { CodeField } from './code-field';
import styles from './project.module.css';
import { ReadOnlyField } from './read-only-field';
import { SubItemDerivedFields } from './sub-item-derived-fields';

import type {
  IProject,
  IProjectFormOptions,
  IProjectSubItem,
  ISaveProjectSubItemInput,
} from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { ISubItemFormValues } from '../schemas';

interface ISubItemFormFieldsProps {
  form: UseFormReturn<ISubItemFormValues, unknown, ISaveProjectSubItemInput>;
  project: IProject;
  /** The sub item edited; `null` adds one. */
  subItem: IProjectSubItem | null;
  options: IProjectFormOptions | undefined;
  errorOf: (field: keyof ISubItemFormValues) => string | undefined;
}

/** Bảng 4.15b in the layout of Figma 1481:76916. */
export const SubItemFormFields = ({
  form,
  project,
  subItem,
  options,
  errorOf,
}: ISubItemFormFieldsProps) => {
  const { t } = useTranslation('project');
  const costTypeId = useWatch({ control: form.control, name: 'costTypeId' });
  // Luồng hạng mục con bước 2: the cost type the sub item has stays, even out of use (1g).
  const costTypes = withKept(options?.costTypes ?? [], subItem?.costType ?? null);
  const projectCost = options?.projectCost;
  // Bước 4: under a closed project only the name changes.
  const isClosed = project.status === EProjectStatus.Closed;
  const nameError = errorOf('name');
  const costTypeError = errorOf('costTypeId');

  return (
    <div className={styles.formFields}>
      <ReadOnlyField
        id="sub-item-project"
        label={t('field.project')}
        value={t('format.title', { code: project.code, name: project.name })}
      />
      <ReadOnlyField
        id="sub-item-category"
        label={t('field.category')}
        value={
          projectCost ? t('format.title', { code: projectCost.code, name: projectCost.name }) : ''
        }
      />
      <div className={styles.wide}>
        <CodeField
          error={errorOf('code')}
          id="sub-item-code"
          isLocked={isClosed || subItem?.isUsed === true}
          label={t('field.subItemCode')}
          maxLength={PROJECT_SUB_ITEM_CODE_MAX_LENGTH}
          registration={form.register('code')}
          onPasted={() => {
            void form.trigger('code');
          }}
        />
      </div>
      <Field data-invalid={Boolean(nameError)}>
        <FieldLabel className={styles.required} htmlFor="sub-item-name">
          {t('field.subItemName')}
        </FieldLabel>
        <LimitedInput
          aria-invalid={Boolean(nameError)}
          cutNote={t('error.subItemNameCut')}
          id="sub-item-name"
          maxLength={PROJECT_SUB_ITEM_NAME_MAX_LENGTH}
          {...form.register('name')}
        />
        <FieldError>{nameError}</FieldError>
      </Field>
      {subItem && isClosed ? (
        <ReadOnlyField
          id="sub-item-cost-type"
          label={t('field.costType')}
          value={t('format.title', { code: subItem.costType.code, name: subItem.costType.name })}
        />
      ) : (
        <Field data-invalid={Boolean(costTypeError)}>
          <FieldLabel className={styles.required} htmlFor="sub-item-cost-type">
            {t('field.costType')}
          </FieldLabel>
          <Select
            aria-invalid={Boolean(costTypeError)}
            className={styles.select}
            id="sub-item-cost-type"
            {...form.register('costTypeId')}
          >
            <SelectOption value="">{t('field.chooseCostType')}</SelectOption>
            {costTypes.map((costType) => (
              <SelectOption key={costType.id} value={costType.id}>
                {t('format.title', { code: costType.code, name: costType.name })}
              </SelectOption>
            ))}
          </Select>
          <FieldError>{costTypeError}</FieldError>
        </Field>
      )}
      <SubItemDerivedFields
        costType={costTypes.find(({ id }) => id === costTypeId)}
        projectCost={projectCost}
      />
    </div>
  );
};
