import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, cn, FileTextIcon, UploadIcon } from '@mindra-ui';

import styles from './partner-import-file-picker.module.css';

import type { ChangeEvent, DragEvent } from 'react';

/** The picker offers `.xlsx` files; one of another kind, dropped on it, is refused by its name. */
const XLSX_TYPES = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

interface IPartnerImportFilePickerProps {
  /** Id of the file input, which the field label points at. */
  id: string;
  file: File | null;
  /** Id of the message that says what is wrong with the file. */
  errorId: string;
  isInvalid: boolean;
  isDisabled: boolean;
  onChoose: (file: File | null) => void;
}

/**
 * "Tệp Excel theo mẫu" of design 4.6: a drop zone from a tablet up, a box to tap on a phone, and
 * once a file is chosen, its name with "Gỡ". A file dropped on either state replaces the one
 * chosen.
 */
export const PartnerImportFilePicker = ({
  id,
  file,
  errorId,
  isInvalid,
  isDisabled,
  onChoose,
}: IPartnerImportFilePickerProps) => {
  const { t } = useTranslation('partner');
  const [isDragging, setIsDragging] = useState(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    onChoose(input.files?.[0] ?? null);
    // Picking the same file again after "Gỡ" still counts as a choice.
    input.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isDisabled) setIsDragging(true);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (!isDisabled) onChoose(event.dataTransfer.files[0] ?? null);
  };

  return (
    <div
      className={cn(styles.picker, isDragging && styles.dragging)}
      onDragLeave={() => setIsDragging(false)}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <input
        accept={XLSX_TYPES}
        aria-describedby={errorId}
        aria-invalid={isInvalid}
        className={styles.input}
        disabled={isDisabled}
        id={id}
        onChange={handleChange}
        type="file"
      />
      {file ? (
        <div className={cn(styles.box, styles.chosen, isInvalid && styles.invalid)}>
          <FileTextIcon className={styles.icon} />
          <span className={cn(styles.name, 'mindra-text-sm-regular')} title={file.name}>
            {file.name}
          </span>
          <Button
            aria-label={t('import.upload.removeFile', { name: file.name })}
            disabled={isDisabled}
            onClick={() => onChoose(null)}
            size="sm"
            variant="ghost"
          >
            {t('import.upload.remove')}
          </Button>
        </div>
      ) : (
        <label
          className={cn(styles.box, styles.dropZone, isInvalid && styles.invalid)}
          htmlFor={id}
        >
          <UploadIcon className={cn(styles.icon, styles.wideOnly)} />
          <span className={cn(styles.wideOnly, 'mindra-text-sm-regular')}>
            {t('import.upload.drop')}
          </span>
          <span className={cn(styles.phoneOnly, 'mindra-text-sm-regular')}>
            {t('import.upload.choose')}
          </span>
        </label>
      )}
    </div>
  );
};
