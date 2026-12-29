import { useState } from 'react';

import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { useReadFailureText } from '@/features/list-filter';
import { getReadError } from '@/lib';
import { cn, Field, FieldError, FieldLabel, MultiSelect, SelectOption } from '@mindra-ui';

import { formatPartnerLabel } from '../format';
import { usePartnerGroupsQuery } from '../use-partner-groups';
import styles from './partner-form.module.css';

import type { ICodedRef } from '@finny/shared';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerGroupsFieldProps extends IPartnerFieldState {
  form: TPartnerFormApi;
  id: string;
}

/**
 * The groups to pick from, by code as the backend lists the groups of a partner. A group picked or
 * come with the partner stays among them after it left the catalog, so that it can be taken out; the
 * catalog, given last, has the name of today.
 */
const listChoices = (...sources: ICodedRef[][]): ICodedRef[] => {
  const byId = new Map(sources.flat().map(({ id, code, name }) => [id, { id, code, name }]));
  return [...byId.values()].toSorted((one, other) => (one.code < other.code ? -1 : 1));
};

/**
 * "Nhóm đối tác" (table 4.2, field 18): the groups the partner is in, any number up to the limit of
 * the schema. A new one has to be in use, while the partner keeps a group that has stopped (QT-35).
 * With no group at all the box says who adds one, and where. A catalog that could not be read says so
 * in the form, with "Tải lại": what was typed stays.
 */
export const PartnerGroupsField = ({ form, id, isInvalid, error }: IPartnerGroupsFieldProps) => {
  const { t } = useTranslation('partner');
  const getFailureText = useReadFailureText();
  const catalog = usePartnerGroupsQuery({ isActive: true });
  const {
    field: { ref, value: picked, onBlur, onChange },
  } = useController({ control: form.control, name: 'groups' });
  const [cameWith] = useState(picked);
  const choices = listChoices(picked, cameWith, catalog.data ?? []);
  const failure = catalog.data ? null : getReadError(catalog);
  // Said by the box itself: there is nothing to pick, so nothing to say of picking either.
  const isEmpty = catalog.data !== undefined && choices.length === 0;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const isGone = (group: ICodedRef): boolean =>
    catalog.data !== undefined &&
    ![...catalog.data, ...cameWith].some((known) => known.id === group.id);

  const handleRetry = (): void => {
    void catalog.refetch();
  };

  return (
    <Field className={styles.wide} data-invalid={isInvalid}>
      <FieldLabel htmlFor={id}>{t('field.groups')}</FieldLabel>
      <MultiSelect
        ref={ref}
        aria-describedby={cn(!isEmpty && hintId, error && errorId) || undefined}
        aria-invalid={isInvalid}
        disabled={choices.length === 0}
        id={id}
        onBlur={onBlur}
        onValueChange={(ids) => onChange(choices.filter((group) => ids.includes(group.id)))}
        placeholder={t(isEmpty ? 'form.groupsEmpty' : 'form.groupsPlaceholder')}
        value={picked.map((group) => group.id)}
      >
        {choices.map((group) => (
          <SelectOption key={group.id} value={group.id}>
            {isGone(group)
              ? t('form.groupGone', { group: formatPartnerLabel(group) })
              : formatPartnerLabel(group)}
          </SelectOption>
        ))}
      </MultiSelect>
      {isEmpty ? null : (
        <p className={cn(styles.hint, 'mindra-text-xs-regular')} id={hintId}>
          {t('form.groupsHint')}
        </p>
      )}
      <FieldError id={errorId}>{error}</FieldError>
      {failure ? (
        <ReadFailure describeError={getFailureText} error={failure} onRetry={handleRetry} />
      ) : null}
    </Field>
  );
};
