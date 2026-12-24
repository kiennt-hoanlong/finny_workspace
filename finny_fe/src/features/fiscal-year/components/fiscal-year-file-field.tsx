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
  Input,
  UploadIcon,
} from '@mindra-ui';

import styles from './fiscal-year.module.css';

import type { ChangeEvent } from 'react';

import type { TFiscalYearFormFile } from '../schemas';

interface IFiscalYearFileFieldProps {
  id: string;
  label: string;
  value: TFiscalYearFormFile | null;
  /** Where a file the year holds already downloads from; a file just picked has none. */
  downloadUrl: string | null;
  /** Shown, never changed: the statements of a year whose issue date is filled. */
  isReadOnly: boolean;
  errorText: string | null;
  hint: string | null;
  /** The file whose upload got no answer, of this field or of another. */
  lostFile: File | null;
  className?: string;
  onChange: (file: File | null) => void;
}

/**
 * A file of the year (Bảng 4.3 rows 9 and 12): "Chọn tệp" while empty, then the name of the
 * file with "Gỡ" (Figma 752:26035). The size is checked by the form before anything is read.
 */
export const FiscalYearFileField = ({
  id,
  label,
  value,
  downloadUrl,
  isReadOnly,
  errorText,
  hint,
  lostFile,
  className,
  onChange,
}: IFiscalYearFileFieldProps) => {
  const { t } = useTranslation('fiscalYear');
  const isLost = lostFile !== null && value?.file === lostFile;

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    onChange(event.currentTarget.files?.[0] ?? null);
  };

  const renderEmpty = () =>
    isReadOnly ? (
      <Input readOnly className={styles.readOnly} id={id} value="" />
    ) : (
      // The browser's own box speaks the browser's language: it stays for the keyboard and for
      // screen readers, and a button of ours, its label, is what shows (as the partner import).
      <span className={styles.filePicker}>
        <input
          aria-invalid={Boolean(errorText)}
          className={styles.fileInput}
          id={id}
          onChange={handleChange}
          type="file"
        />
        <label
          className={buttonVariants({ variant: 'outline', className: styles.fileButton })}
          htmlFor={id}
        >
          <UploadIcon />
          {t('action.chooseFile')}
        </label>
      </span>
    );

  const renderChosen = (file: TFiscalYearFormFile) => (
    <div className={cn(styles.fileBox, isReadOnly && styles.readOnly)}>
      <FileTextIcon className={styles.fileIcon} />
      {downloadUrl ? (
        <a
          className={cn(styles.fileName, styles.fileLink, 'mindra-text-sm-regular')}
          download={file.fileName}
          href={downloadUrl}
          title={file.fileName}
        >
          {file.fileName}
        </a>
      ) : (
        <span className={cn(styles.fileName, 'mindra-text-sm-regular')} title={file.fileName}>
          {file.fileName}
        </span>
      )}
      {isReadOnly ? null : (
        <Button onClick={() => onChange(null)} size="sm" variant="ghost">
          {t('action.removeFile')}
        </Button>
      )}
    </div>
  );

  return (
    <Field className={className} data-invalid={Boolean(errorText) || isLost}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {value ? renderChosen(value) : renderEmpty()}
      {hint && !errorText ? (
        <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{hint}</p>
      ) : null}
      <FieldError>{errorText}</FieldError>
      {isLost ? <UploadReload inputId={id} onClear={() => onChange(null)} /> : null}
    </Field>
  );
};
