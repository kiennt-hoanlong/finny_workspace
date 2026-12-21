import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { isFileTooLarge } from '@/features/stored-file';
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

import styles from './approval.module.css';

import type { ChangeEvent } from 'react';

interface IApprovalEvidenceFieldProps {
  files: File[];
  onChange: (files: File[]) => void;
}

/**
 * "Tệp căn cứ" of the send dialog (FIN-21 4.9 bước 2, Figma 739:23614): not required, several
 * files, each at most 20 MB. A larger one is not taken and says so; the reason typed stays.
 */
export const ApprovalEvidenceField = ({ files, onChange }: IApprovalEvidenceFieldProps) => {
  const { t } = useTranslation('approval');
  const [tooLarge, setTooLarge] = useState<string | null>(null);

  const handlePick = (event: ChangeEvent<HTMLInputElement>): void => {
    const picked = [...(event.currentTarget.files ?? [])];
    const large = picked.find(isFileTooLarge);
    setTooLarge(large ? large.name : null);
    onChange([...files, ...picked.filter((file) => !isFileTooLarge(file))]);
  };
  const remove = (place: number): void => onChange(files.filter((_, index) => index !== place));

  return (
    <Field data-invalid={tooLarge !== null}>
      <FieldLabel htmlFor="approval-evidence">{t('send.evidence')}</FieldLabel>
      {files.map((file, place) => (
        <div key={`${file.name}:${String(place)}`} className={styles.fileBox}>
          <FileTextIcon />
          <span className={cn(styles.fileName, 'mindra-text-sm-regular')} title={file.name}>
            {file.name}
          </span>
          <Button
            aria-label={t('send.removeFile', { name: file.name })}
            onClick={() => remove(place)}
            size="sm"
            variant="ghost"
          >
            {t('action.removeFile')}
          </Button>
        </div>
      ))}
      <span className={styles.filePicker}>
        <input
          multiple
          className={styles.fileInput}
          id="approval-evidence"
          onChange={handlePick}
          type="file"
        />
        <label
          className={buttonVariants({ variant: 'outline', className: styles.fileButton })}
          htmlFor="approval-evidence"
        >
          <UploadIcon />
          {t('action.chooseFiles')}
        </label>
      </span>
      {tooLarge === null ? (
        <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{t('send.evidenceHint')}</p>
      ) : null}
      <FieldError>
        {tooLarge === null ? null : t('error.evidenceTooLarge', { name: tooLarge })}
      </FieldError>
    </Field>
  );
};
