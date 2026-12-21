import { useRef, useState } from 'react';

import { cn, Field, FieldError, FieldLabel } from '@mindra-ui';

import styles from './approval.module.css';

import type { ChangeEvent, ClipboardEvent, ComponentProps } from 'react';

interface IApprovalTextFieldProps extends Omit<ComponentProps<'textarea'>, 'id'> {
  id: string;
  label: string;
  errorText: string | undefined;
  /** Said under the box when a paste was cut at `maxLength`. */
  cutNote?: string;
  isRequired?: boolean;
}

/**
 * A box on several lines: "Lý do" of the send dialog and "Ý kiến" of a decision. With `maxLength`
 * (500 for the reason, FIN-21 4.9 bước 2, kiểm thêm #10) typing stops there and a longer paste is
 * cut and says so under the box (#6, FIN-01 mục 6 dòng 22 d).
 */
export const ApprovalTextField = ({
  id,
  label,
  errorText,
  cutNote,
  isRequired = false,
  maxLength,
  placeholder,
  onChange,
  onPaste,
  ...props
}: IApprovalTextFieldProps) => {
  const [isCut, setIsCut] = useState(false);
  // The change a paste makes comes right after it: that one keeps the note.
  const isPasting = useRef(false);

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const box = event.currentTarget;
    const pasted = event.clipboardData.getData('text');
    const replaced = box.selectionEnd - box.selectionStart;
    isPasting.current = true;
    setIsCut(maxLength !== undefined && box.value.length - replaced + pasted.length > maxLength);
    onPaste?.(event);
  };
  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    if (!isPasting.current) setIsCut(false);
    isPasting.current = false;
    onChange?.(event);
  };

  return (
    <Field data-invalid={Boolean(errorText)}>
      <FieldLabel className={cn(isRequired && styles.required)} htmlFor={id}>
        {label}
      </FieldLabel>
      <textarea
        aria-invalid={Boolean(errorText)}
        className={styles.textarea}
        id={id}
        maxLength={maxLength}
        onChange={handleChange}
        onPaste={handlePaste}
        placeholder={placeholder}
        {...props}
      />
      {isCut ? (
        <p className={cn(styles.cutNote, 'mindra-text-sm-regular')} role="status">
          {cutNote}
        </p>
      ) : null}
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};
