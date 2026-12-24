import { useState } from 'react';

import { EApiErrorCode, ECashSourceKind } from '@finny/shared';
import { useController, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  findFileRefusal,
  getLostFile,
  isDocumentFile,
  isFileTooLarge,
  UploadReload,
} from '@/features/stored-file';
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

import styles from './cash-source.module.css';

import type { ChangeEvent } from 'react';

import type { ICashSourceFieldsProps } from '../types-form';

type TCashSourceFileFieldProps = Pick<ICashSourceFieldsProps, 'form' | 'rules'> & {
  /** The last refusal of a save: said here when it is about the file, or its upload was lost. */
  error: unknown;
};

const INPUT_ID = 'cash-source-file';

const { UploadFileTooLarge, UploadFileTypeNotAllowed } = EApiErrorCode;

const findProblem = (file: File) => {
  if (!isDocumentFile(file)) return UploadFileTypeNotAllowed;
  return isFileTooLarge(file) ? UploadFileTooLarge : null;
};

/**
 * "Tệp xác nhận mở tài khoản" of a bank source (Bảng 4.16 row 13): not required (issue #18). A
 * file over 20 MB (3l), or no PDF nor photo, is not taken and the form keeps its data; without a
 * file the yellow reminder of 3f stays under the field.
 */
export const CashSourceFileField = ({ form, rules, error }: TCashSourceFileFieldProps) => {
  const { t } = useTranslation('cashSource');
  const kind = useWatch({ control: form.control, name: 'kind' });
  const {
    field: { value: file, onChange },
  } = useController({ control: form.control, name: 'confirmationFile' });
  const [problem, setProblem] = useState<string | null>(null);
  const isReadOnly = rules.isOnlyNameEditable;

  if (kind !== ECashSourceKind.Bank) return null;

  const handlePick = (event: ChangeEvent<HTMLInputElement>): void => {
    const picked = event.currentTarget.files?.[0] ?? null;
    if (!picked) return;
    const code = findProblem(picked);
    setProblem(code && t(`error.${code}`, { name: picked.name }));
    if (!code) onChange(picked);
  };
  const isLost = file !== null && file === getLostFile(error);
  const fileName = file instanceof File ? file.name : file?.fileName;
  const refusal = findFileRefusal(error, file);
  const errorText = refusal ? t(`error.${refusal}`, { name: fileName }) : problem;

  return (
    <Field className={styles.wide} data-invalid={errorText !== null || isLost}>
      <FieldLabel htmlFor={INPUT_ID}>{t('field.confirmationFile')}</FieldLabel>
      {fileName ? (
        <div className={cn(styles.fileBox, isReadOnly && styles.readOnly)}>
          <FileTextIcon />
          <span className={cn(styles.fileName, 'mindra-text-sm-regular')} title={fileName}>
            {fileName}
          </span>
          {isReadOnly ? null : (
            <Button onClick={() => onChange(null)} size="sm" variant="ghost">
              {t('action.removeFile')}
            </Button>
          )}
        </div>
      ) : null}
      {!fileName && !isReadOnly ? (
        <span className={styles.filePicker}>
          <input className={styles.fileInput} id={INPUT_ID} onChange={handlePick} type="file" />
          <label
            className={buttonVariants({ variant: 'outline', className: styles.fileButton })}
            htmlFor={INPUT_ID}
          >
            <UploadIcon />
            {t('action.chooseFile')}
          </label>
        </span>
      ) : null}
      <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{t('form.fileHint')}</p>
      {fileName || errorText ? null : (
        <p className={cn(styles.warning, 'mindra-text-xs-regular')} role="status">
          {t('warning.MISSING_FILE')}
        </p>
      )}
      <FieldError>{errorText}</FieldError>
      {isLost ? <UploadReload inputId={INPUT_ID} onClear={() => onChange(null)} /> : null}
    </Field>
  );
};
