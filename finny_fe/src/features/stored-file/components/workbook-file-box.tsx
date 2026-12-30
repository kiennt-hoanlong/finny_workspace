import { cn, UploadIcon } from '@mindra-ui';

import styles from './workbook-file-box.module.css';

import type { ChangeEvent } from 'react';

/** What a browser offers in the file dialog. */
const WORKBOOK_ACCEPT = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

interface IWorkbookFileBoxProps {
  /** Id of the file input: the label of the field points at it, and `reopenFileBox` opens it. */
  id: string;
  file: File | null;
  /** In the box until a file is chosen. */
  placeholder: string;
  /** Id of the message that says what is wrong with the file; none while nothing is. */
  errorId: string | undefined;
  isInvalid: boolean;
  isDisabled: boolean;
  onChoose: (file: File | null) => void;
}

/**
 * "Tệp Excel" of an import of FIN-13 (design 4.16): a box like a text field that holds the name of
 * the file chosen. A click, or Space on the box, opens the browser's file dialog; choosing again
 * replaces the file.
 */
export const WorkbookFileBox = ({
  id,
  file,
  placeholder,
  errorId,
  isInvalid,
  isDisabled,
  onChoose,
}: IWorkbookFileBoxProps) => {
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const input = event.currentTarget;
    onChoose(input.files?.[0] ?? null);
    // Choosing the same file again, once it was corrected, still counts as a choice.
    input.value = '';
  };

  return (
    <div className={styles.picker}>
      <input
        aria-required
        accept={WORKBOOK_ACCEPT}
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
        <UploadIcon className={styles.icon} />
        {file ? (
          <span className={styles.name} title={file.name}>
            {file.name}
          </span>
        ) : (
          <span className={cn(styles.name, styles.placeholder)}>{placeholder}</span>
        )}
      </label>
    </div>
  );
};
