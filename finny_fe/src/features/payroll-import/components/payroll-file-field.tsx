import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { PAYROLL_FILE_ACCEPT } from '../form-schemas';
import styles from './payroll-file-field.module.css';

import type { ChangeEvent } from 'react';

interface IPayrollFileFieldProps {
  /** Id of the file input, which the field label points at. */
  id: string;
  file: File | null;
  /** Id of the message that says what is wrong with the file; none while nothing is. */
  errorId: string | undefined;
  isInvalid: boolean;
  isDisabled: boolean;
  onChoose: (file: File | null) => void;
}

/**
 * "Tệp bảng lương" of design 4.16 bước 2: a box like a text field that holds the name of the file
 * chosen. A click, or Space on the box, opens the browser's file dialog; choosing again replaces
 * the file.
 */
export const PayrollFileField = ({
  id,
  file,
  errorId,
  isInvalid,
  isDisabled,
  onChoose,
}: IPayrollFileFieldProps) => {
  const { t } = useTranslation('payrollImport');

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
        accept={PAYROLL_FILE_ACCEPT}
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
