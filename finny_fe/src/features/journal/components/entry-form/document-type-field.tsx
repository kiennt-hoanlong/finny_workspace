import { useId } from 'react';

import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import styles from './entry-form.module.css';

import type { IAccountingLookups } from '@finny/shared';

import type { TEntryFormApi } from './use-entry-lines';

interface IDocumentTypeFieldProps {
  form: TEntryFormApi;
  documentTypes: IAccountingLookups['documentTypes'];
  /** What the last save found wrong with the type. */
  error: string | undefined;
  /** "Sửa bút toán" keeps the type the entry was posted with. */
  isLocked: boolean;
}

/** "Loại chứng từ" of "Thông tin chung" (Bảng 4.2a). */
export const DocumentTypeField = ({
  form,
  documentTypes,
  error: refusal,
  isLocked,
}: IDocumentTypeFieldProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const { control, register } = form;
  const [chosenId, savedType, isTypeStopped] = useWatch({
    control,
    name: ['documentTypeId', 'savedType', 'isTypeStopped'],
  });
  const stopped = isTypeStopped && !chosenId ? t('entryForm.copy.documentTypeStopped') : undefined;
  const error = refusal ?? stopped;
  const isOffered = documentTypes.some((type) => type.id === chosenId);
  // A type stopped since the entry was saved is named until another one takes its place.
  const stoppedType = !isOffered && savedType?.id === chosenId ? savedType : null;

  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('entryForm.general.documentType')}</FieldLabel>
      <Select
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={error ? true : undefined}
        className={styles.select}
        disabled={isLocked}
        id={id}
        {...register('documentTypeId')}
      >
        <SelectOption value="">{t('entryForm.general.none')}</SelectOption>
        {stoppedType ? (
          <SelectOption value={stoppedType.id}>{stoppedType.name}</SelectOption>
        ) : null}
        {documentTypes.map((type) => (
          <SelectOption key={type.id} value={type.id}>
            {type.name}
          </SelectOption>
        ))}
      </Select>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </Field>
  );
};
