import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  Button,
  buttonVariants,
  cn,
  Field,
  FieldError,
  FieldLabel,
  FileTextIcon,
  UploadIcon,
} from '@mindra-ui';

import styles from './accounting-policy.module.css';

import type { ChangeEvent } from 'react';
import type { Control } from 'react-hook-form';

import type { TRegulationFormValues } from '../schemas';

/**
 * "Tệp văn bản đã ký" (Bảng 4.7a dòng 7): not required. The file is stored only when "Lưu" is
 * pressed; one over 20 MB stops "Lưu" with the sentence of 3f and the form keeps its data.
 */
export const RegulationFileField = ({ control }: { control: Control<TRegulationFormValues> }) => {
  const { t } = useTranslation('accountingPolicy');
  const {
    field: { value: file, onChange },
    fieldState: { error },
  } = useController({ control, name: 'signedFile' });
  const handlePick = (event: ChangeEvent<HTMLInputElement>): void => {
    const picked = event.currentTarget.files?.[0] ?? null;
    if (picked) onChange(picked);
  };
  const fileName = file instanceof File ? file.name : file?.fileName;

  return (
    <Field className={styles.wide} data-invalid={error !== undefined}>
      <FieldLabel htmlFor="regulation-file">{t('regulation.field.signedFile')}</FieldLabel>
      {fileName ? (
        <div className={styles.fileBox}>
          <FileTextIcon />
          <span className={cn(styles.fileName, 'mindra-text-sm-regular')} title={fileName}>
            {fileName}
          </span>
          <Button onClick={() => onChange(null)} size="sm" variant="ghost">
            {t('action.removeFile')}
          </Button>
        </div>
      ) : (
        <span>
          <input
            className={styles.fileInput}
            id="regulation-file"
            onChange={handlePick}
            type="file"
          />
          <label className={buttonVariants({ variant: 'outline' })} htmlFor="regulation-file">
            <UploadIcon />
            {t('action.chooseFile')}
          </label>
        </span>
      )}
      <p className={cn(styles.muted, 'mindra-text-xs-regular')}>
        {t('regulation.hint.signedFile')}
      </p>
      <FieldError>{error ? t('error.fileTooLarge', { name: fileName }) : null}</FieldError>
    </Field>
  );
};
