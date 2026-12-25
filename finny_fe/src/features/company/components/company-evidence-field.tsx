import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getLostFile, isDocumentFile, isFileTooLarge, UploadReload } from '@/features/stored-file';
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

import { getEvidenceErrorKey } from '../format';
import styles from './company-evidence-field.module.css';

import type { ChangeEvent, DragEvent } from 'react';

const INPUT_ID = 'company-evidence';
const ACCEPT = '.pdf,.jpg,.jpeg,.png';

interface ICompanyEvidenceFieldProps {
  label: string;
  isRequired?: boolean;
  file: File | null;
  onChange: (file: File | null) => void;
  /** The last save that failed and the file it sent: another file chosen since is not refused. */
  failure: { error: unknown; file: File | null };
}

/** S1f: what is wrong with a file before it is sent, as a key of the `company` namespace. */
const findPickError = (file: File): string | null => {
  if (!isDocumentFile(file)) return 'form.error.evidenceInvalid';
  return isFileTooLarge(file) ? 'form.error.evidenceTooLarge' : null;
};

/**
 * "Tệp căn cứ" of the company dialogs (FIN-01 UC 4.6, S1f; Figma 822:11754, 822:12967): a file is
 * chosen or dropped. One that cannot be taken is not, and the sentence of S1f names it; what the
 * form holds stays.
 */
export const CompanyEvidenceField = ({
  label,
  isRequired = false,
  file,
  onChange,
  failure,
}: ICompanyEvidenceFieldProps) => {
  const { t } = useTranslation('company');
  const [refused, setRefused] = useState<{ key: string; name: string } | null>(null);
  const isSentFile = file !== null && file === failure.file;
  const isLost = isSentFile && getLostFile(failure.error) === file;
  const sentKey = isSentFile ? getEvidenceErrorKey(failure.error) : undefined;
  const errorText = refused
    ? t(refused.key, { name: refused.name })
    : sentKey && t(sentKey, { name: file?.name });

  const take = (picked: File | undefined): void => {
    if (!picked) return;
    const key = findPickError(picked);
    setRefused(key === null ? null : { key, name: picked.name });
    if (key === null) onChange(picked);
  };
  const handlePick = (event: ChangeEvent<HTMLInputElement>): void => {
    const input = event.currentTarget;
    take(input.files?.[0]);
    // Picking the same file again still counts as a choice.
    input.value = '';
  };
  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    take(event.dataTransfer.files[0]);
  };
  const clear = (): void => {
    setRefused(null);
    onChange(null);
  };

  return (
    <Field className={styles.field} data-invalid={Boolean(errorText) || isLost}>
      <FieldLabel className={cn(isRequired && styles.required)} htmlFor={INPUT_ID}>
        {label}
      </FieldLabel>
      <div onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
        {file ? (
          <div className={styles.box}>
            <FileTextIcon aria-hidden="true" />
            <span className={cn(styles.name, 'mindra-text-sm-regular')} title={file.name}>
              {file.name}
            </span>
            <Button
              aria-label={t('form.evidenceRemoveFile', { name: file.name })}
              onClick={clear}
              size="sm"
              type="button"
              variant="ghost"
            >
              {t('form.evidenceRemove')}
            </Button>
          </div>
        ) : (
          <div className={cn(styles.box, styles.empty)}>
            <span className={cn(styles.name, 'mindra-text-sm-regular')}>
              {t('form.evidenceDrop')}
            </span>
            <input
              accept={ACCEPT}
              className={styles.input}
              id={INPUT_ID}
              onChange={handlePick}
              type="file"
            />
            <label
              className={buttonVariants({ variant: 'outline', className: styles.button })}
              htmlFor={INPUT_ID}
            >
              <UploadIcon aria-hidden="true" />
              {t('form.evidenceChoose')}
            </label>
          </div>
        )}
      </div>
      <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('form.evidenceHint')}</p>
      <FieldError>{errorText}</FieldError>
      {isLost ? <UploadReload inputId={INPUT_ID} onClear={clear} /> : null}
    </Field>
  );
};
