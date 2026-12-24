import { useState } from 'react';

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

import styles from './approval.module.css';

import type { ChangeEvent } from 'react';

const INPUT_ID = 'approval-evidence';

interface IApprovalEvidenceFieldProps {
  files: File[];
  /** The file whose upload got no answer; nothing was sent, so "Tải lại" picks them all again. */
  lostFile: File | null;
  onChange: (files: File[]) => void;
}

/**
 * "Tệp căn cứ" of the send dialog (FIN-21 4.9 bước 2, Figma 739:23614): not required, several
 * files, each at most 20 MB. A larger one is not taken and says so; the reason typed stays.
 */
export const ApprovalEvidenceField = ({
  files,
  lostFile,
  onChange,
}: IApprovalEvidenceFieldProps) => {
  const { t } = useTranslation('approval');
  const [tooLarge, setTooLarge] = useState<string | null>(null);
  const isLost = lostFile !== null && files.includes(lostFile);

  const handlePick = (event: ChangeEvent<HTMLInputElement>): void => {
    const picked = [...(event.currentTarget.files ?? [])];
    const large = picked.find(isFileTooLarge);
    setTooLarge(large ? large.name : null);
    onChange([...files, ...picked.filter((file) => !isFileTooLarge(file))]);
  };
  const remove = (place: number): void => onChange(files.filter((_, index) => index !== place));

  return (
    <Field data-invalid={tooLarge !== null || isLost}>
      <FieldLabel htmlFor={INPUT_ID}>{t('send.evidence')}</FieldLabel>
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
          id={INPUT_ID}
          onChange={handlePick}
          type="file"
        />
        <label
          className={buttonVariants({ variant: 'outline', className: styles.fileButton })}
          htmlFor={INPUT_ID}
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
      {isLost ? <UploadReload inputId={INPUT_ID} onClear={() => onChange([])} /> : null}
    </Field>
  );
};
