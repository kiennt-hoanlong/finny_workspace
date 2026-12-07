import { useRef, useState } from 'react';

import { useControllableState } from '../../hooks';
import { CalendarIcon } from '../../icons';
import { cn, formatIsoAsVnDate, maskVnDateText, parseVnDate } from '../../utils';
import groupStyles from '../input/input-group.module.css';
import styles from './date-input.module.css';

import type { ComponentProps } from 'react';

type TDateInputProps = Omit<
  ComponentProps<'input'>,
  'value' | 'defaultValue' | 'onChange' | 'type'
> & {
  /** ISO date `YYYY-MM-DD`, or null. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  /** Name of the calendar button, e.g. "Chọn ngày". */
  pickerLabel: string;
};

/**
 * Figma "Date Input": typed as dd/mm/yyyy (slashes added automatically), reported as ISO.
 * The calendar button opens the browser date picker (Figma has no calendar design).
 */
export const DateInput = ({
  value,
  defaultValue = null,
  onValueChange,
  pickerLabel,
  className,
  disabled,
  onBlur,
  onFocus,
  ...props
}: TDateInputProps) => {
  const pickerRef = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [draft, setDraft] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const text = draft ?? (current ? formatIsoAsVnDate(current) : '');
  const isInvalid = !isEditing && text !== '' && parseVnDate(text) === null;

  const commit = (iso: string | null) => {
    if (iso !== current) setCurrent(iso);
  };

  return (
    <div className={cn(groupStyles.group, className)}>
      <input
        aria-invalid={isInvalid || undefined}
        className={groupStyles.control}
        disabled={disabled}
        inputMode="numeric"
        value={text}
        onBlur={(event) => {
          setIsEditing(false);
          if (text === '' || parseVnDate(text) !== null) setDraft(null);
          onBlur?.(event);
        }}
        onChange={(event) => {
          const masked = maskVnDateText(event.target.value);
          setDraft(masked);
          commit(parseVnDate(masked));
        }}
        onFocus={(event) => {
          setIsEditing(true);
          onFocus?.(event);
        }}
        {...props}
      />
      <button
        aria-label={pickerLabel}
        className={groupStyles.adornmentButton}
        disabled={disabled}
        onClick={() => pickerRef.current?.showPicker()}
        type="button"
      >
        <CalendarIcon />
      </button>
      <input
        ref={pickerRef}
        aria-hidden="true"
        className={styles.picker}
        disabled={disabled}
        tabIndex={-1}
        type="date"
        value={current ?? ''}
        onChange={(event) => {
          setDraft(null);
          commit(event.target.value || null);
        }}
      />
    </div>
  );
};
