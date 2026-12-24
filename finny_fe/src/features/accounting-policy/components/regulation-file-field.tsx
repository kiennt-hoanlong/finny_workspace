import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { findFileRefusal, getLostFile, UploadReload } from '@/features/stored-file';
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
  /** The last refusal of a save: said here when it is about the file, or its upload was lost. */
  refusal: unknown;
}

/**
 * "Tệp văn bản đã ký" (Bảng 4.7a dòng 7): not required. The file is stored only when "Lưu" is
 * pressed; one over 20 MB (3f), or no PDF nor photo, stops "Lưu" and the form keeps its data.
 */
export const RegulationFileField = ({ control, refusal }: IRegulationFileFieldProps) => {
  const { t } = useTranslation('accountingPolicy');
  const {
    field: { value: file, onChange },
    fieldState: { error },
  } = useController({ control, name: 'signedFile' });
  const handlePick = (event: ChangeEvent<HTMLInputElement>): void => {
    const picked = event.currentTarget.files?.[0] ?? null;
    if (picked) onChange(picked);
  };
  const isLost = file !== null && file === getLostFile(refusal);
  const fileName = file instanceof File ? file.name : file?.fileName;
  const refusedCode = findFileRefusal(refusal, file);
  const errorKey = error?.message ?? (refusedCode ? `error.${refusedCode}` : null);

  return (
    <Field className={styles.wide} data-invalid={errorKey !== null || isLost}>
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
      <FieldError>{errorKey ? t(errorKey, { name: fileName }) : null}</FieldError>
      {isLost ? <UploadReload inputId={INPUT_ID} onClear={() => onChange(null)} /> : null}
    </Field>
  );
};
