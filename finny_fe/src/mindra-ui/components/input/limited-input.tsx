import { useId } from 'react';

import { usePasteCut } from '../../hooks';
import { cn } from '../../utils';
import { Input } from './input';
import styles from './limited-input.module.css';

import type { ComponentProps, ReactNode } from 'react';

interface ILimitedInputProps extends ComponentProps<'input'> {
  maxLength: number;
  /**
   * What to say under the box when a paste was cut, e.g. "Họ và tên tối đa 200 ký tự…". `null`:
   * nothing, as the box says something else.
   */
  cutNote: ReactNode;
  /** Put on the right of the box, on the same row (the show-password button). */
  suffix?: ReactNode;
  /** The row of the box and its suffix. */
  rowClassName?: string;
  /** The block that holds the row and the note. */
  wrapperClassName?: string;
}

/** An input that takes at most `maxLength` characters and says when a paste was cut. */
export const LimitedInput = ({
  maxLength,
  cutNote,
  suffix,
  rowClassName,
  wrapperClassName,
  onPaste,
  onChange,
  'aria-describedby': describedBy,
  ...props
}: ILimitedInputProps) => {
  const noteId = useId();
  const { isCut, handlePaste, handleChange } = usePasteCut();
  const note = isCut ? cutNote : null;
  const describedByIds = cn(describedBy, note ? noteId : undefined) || undefined;

  return (
    <div className={cn(styles.wrapper, wrapperClassName)}>
      <div className={cn(styles.row, rowClassName)}>
        <Input
          aria-describedby={describedByIds}
          maxLength={maxLength}
          onChange={(event) => {
            handleChange();
            onChange?.(event);
          }}
          onPaste={(event) => {
            handlePaste(event);
            onPaste?.(event);
          }}
          {...props}
        />
        {suffix}
      </div>
      {note ? (
        <p className={styles.note} id={noteId} role="status">
          {note}
        </p>
      ) : null}
    </div>
  );
};
