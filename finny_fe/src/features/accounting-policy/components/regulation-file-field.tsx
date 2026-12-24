import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { UploadReload } from '@/features/stored-file';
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

const INPUT_ID = 'regulation-file';

interface IRegulationFileFieldProps {
  control: Control<TRegulationFormValues>;
  /** The file whose upload got no answer. */
  lostFile: File | null;
}

/**
 * "Tệp văn bản đã ký" (Bảng 4.7a dòng 7): not required. The file is stored only when "Lưu" is
 * pressed; one over 20 MB stops "Lưu" with the sentence of 3f and the form keeps its data.
 */
export const RegulationFileField = ({ control, lostFile }: IRegulationFileFieldProps) => {
  const { t } = useTranslation('accountingPolicy');
  const {
    field: { value: file, onChange },
    fieldState: { error },
  } = useController({ control, name: 'signedFile' });
  const handlePick = (event: ChangeEvent<HTMLInputElement>): void => {
    const picked = event.currentTarget.files?.[0] ?? null;
    if (picked) onChange(picked);
  };
  const isLost = lostFile !== null && file === lostFile;
  const fileName = file instanceof File ? file.name : file?.fileName;

  return (
    <Field className={styles.wide} data-invalid={error !== undefined || isLost}>
      <FieldLabel htmlFor={INPUT_ID}>{t('regulation.field.signedFile')}</FieldLabel>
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
          <input className={styles.fileInput} id={INPUT_ID} onChange={handlePick} type="file" />
          <label className={buttonVariants({ variant: 'outline' })} htmlFor={INPUT_ID}>
            <UploadIcon />
            {t('action.chooseFile')}
          </label>
        </span>
      )}
      <p className={cn(styles.muted, 'mindra-text-xs-regular')}>
        {t('regulation.hint.signedFile')}
      </p>
      <FieldError>{error ? t('error.fileTooLarge', { name: fileName }) : null}</FieldError>
      {isLost ? <UploadReload inputId={INPUT_ID} onClear={() => onChange(null)} /> : null}
    </Field>
  );
};
