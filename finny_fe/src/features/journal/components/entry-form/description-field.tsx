import { useId } from 'react';

import { JOURNAL_DESCRIPTION_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, LimitedInput } from '@mindra-ui';

import type { TEntryFormApi } from './use-entry-lines';

interface IDescriptionFieldProps {
  form: TEntryFormApi;
  /** What the last save found wrong with the description. */
  error?: string;
}

/** "Diễn giải" of "Thông tin chung" (Bảng 4.2a row 6). */
export const DescriptionField = ({ form, error }: IDescriptionFieldProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const label = t('entryForm.general.description');
  const cutNote = t('common:input.cut', { field: label, max: JOURNAL_DESCRIPTION_MAX_LENGTH });

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <LimitedInput
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={error ? true : undefined}
        // One saved while the limit was higher may be over it and just have been pasted into.
        cutNote={error ? null : cutNote}
        id={id}
        maxLength={JOURNAL_DESCRIPTION_MAX_LENGTH}
        {...form.register('description')}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </Field>
  );
};
