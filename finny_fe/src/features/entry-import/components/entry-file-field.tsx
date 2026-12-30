import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { ENTRY_FILE_ACCEPT } from '../form-schemas';
import styles from './entry-file-field.module.css';

import type { ChangeEvent, Ref } from 'react';

interface IEntryFileFieldProps {
  /** Id of the file input, which the field label points at. */
  id: string;
  inputRef: Ref<HTMLInputElement>;
  file: File | null;
  /** Id of the message that says what is wrong with the file; none while nothing is. */
  errorId: string | undefined;
  isDisabled: boolean;
  onChoose: (file: File | null) => void;
}

/**
 * "Tệp Excel" of design 4.17 bước 2: a box like a text field that holds the name of the file
 * chosen. A click, or Space on the box, opens the browser's file dialog; choosing again replaces
 * the file.
 */
export const EntryFileField = ({
  id,
  inputRef,
  file,
  errorId,
  isDisabled,
  onChoose,
}: IEntryFileFieldProps) => {
  const { t } = useTranslation('entryImport');
  const isInvalid = errorId !== undefined;

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const input = event.currentTarget;
    onChoose(input.files?.[0] ?? null);
    // Choosing the same file again, once it was corrected, still counts as a choice.
    input.value = '';
  };

  return (
    <div className={styles.picker}>
      <input
        ref={inputRef}
        aria-required
        accept={ENTRY_FILE_ACCEPT}
        aria-describedby={errorId}
        aria-invalid={isInvalid}
        className={styles.input}
        disabled={isDisabled}
        id={id}
        onChange={handleChange}
        type="file"
      />
      <label
        className={cn(styles.box, isInvalid && styles.invalid, isDisabled && styles.disabled)}
        htmlFor={id}
      >
        {file ? (
          <span className={styles.name} title={file.name}>
            {file.name}
          </span>
        ) : (
          <span className={cn(styles.name, styles.placeholder)}>{t('dialog.file.choose')}</span>
        )}
      </label>
    </div>
  );
};
