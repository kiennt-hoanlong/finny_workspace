import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { isFileTooLarge, UploadReload } from '@/features/stored-file';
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

import { BANK_DOCUMENT_ACCEPT, isBankDocumentName } from '../format';
import styles from './payroll-request.module.css';

import type { ChangeEvent } from 'react';
import type { Control } from 'react-hook-form';

import type { TPayrollRequestFormValues } from '../schemas';

interface IBankDocumentFieldProps {
  control: Control<TPayrollRequestFormValues>;
  /** The sentence of a refused send about the file the field holds. */
  errorText: string | null;
  /** The upload of the file the field holds got no answer: "Tải lại" shows (MSG-CHUNG-35). */
  isLost: boolean;
}

const INPUT_ID = 'payroll-request-document';

const { UploadFileTooLarge, BankDocumentTypeInvalid } = EApiErrorCode;

const findProblem = (file: File) => {
  if (!isBankDocumentName(file.name)) return BankDocumentTypeInvalid;
  return isFileTooLarge(file) ? UploadFileTooLarge : null;
};

/**
 * "Giấy tờ ngân hàng" (Bảng 4.8b, Đ2h): one PDF or photo of 20 MB at most, picked with "Chọn tệp"
 * and uploaded when the request is sent. A file of another kind or too large is not taken, and the
 * rest of the form stays as typed.
 */
export const BankDocumentField = ({ control, errorText, isLost }: IBankDocumentFieldProps) => {
  const { t } = useTranslation('payrollRequest');
  const {
    field: { value: file, onChange },
  } = useController({ control, name: 'document' });
  const [problem, setProblem] = useState<string | null>(null);

  const handlePick = (event: ChangeEvent<HTMLInputElement>): void => {
    const picked = event.currentTarget.files?.[0] ?? null;
    if (!picked) return;
    const code = findProblem(picked);
    setProblem(code && t(`error.${code}`, { name: picked.name }));
    if (!code) onChange(picked);
  };
  const shownError = problem ?? errorText;

  return (
    <Field data-invalid={shownError !== null || isLost}>
      <FieldLabel htmlFor={INPUT_ID}>{t('field.document')}</FieldLabel>
      {file ? (
        <div className={styles.fileBox}>
          <FileTextIcon />
          <span className={cn(styles.fileName, 'mindra-text-sm-regular')} title={file.name}>
            {file.name}
          </span>
          <Button onClick={() => onChange(null)} size="sm" variant="ghost">
            {t('action.removeFile')}
          </Button>
        </div>
      ) : (
        <span className={styles.filePicker}>
          <input
            accept={BANK_DOCUMENT_ACCEPT}
            aria-invalid={shownError ? true : undefined}
            className={styles.fileInput}
            id={INPUT_ID}
            onChange={handlePick}
            type="file"
          />
          <label
            className={buttonVariants({ variant: 'outline', className: styles.fileButton })}
            htmlFor={INPUT_ID}
          >
            <UploadIcon />
            {t('action.chooseFile')}
          </label>
        </span>
      )}
      <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('dialog.fileHint')}</p>
      <FieldError>{shownError}</FieldError>
      {isLost ? <UploadReload inputId={INPUT_ID} onClear={() => onChange(null)} /> : null}
    </Field>
  );
};
