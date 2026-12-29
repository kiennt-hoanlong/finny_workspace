import { useId, useImperativeHandle, useRef, useState } from 'react';

import { useControllableState, usePopup } from '../../hooks';
import { CalendarIcon } from '../../icons';
import { cn, formatDayText, maskVnDateText, parseVnDate, readIsoDate } from '../../utils';
import { Calendar } from '../calendar';
import groupStyles from '../input/input-group.module.css';
import { PopoverPanel } from '../popover';
import styles from './date-input.module.css';

import type { ComponentProps, KeyboardEvent, RefObject } from 'react';

import type { ICalendarProps } from '../calendar';

type TDateInputProps = Omit<
  ComponentProps<'input'>,
  'value' | 'defaultValue' | 'onChange' | 'type' | 'min' | 'max'
> & {
  /**
   * Earliest and latest days (ISO) the calendar lets the user pick. A typed date outside the
   * range is still accepted: validate it with the form's rules.
   */
  min?: string;
  max?: string;
  /**
   * `null` while empty, the ISO date `YYYY-MM-DD` of a real day, or the very text of the box when
   * it is no real day (`31/06/2026`, `31/0`): refuse that one with the form's rules, and read the
   * day with `readIsoDate`.
   */
  value?: string | null;
  defaultValue?: string | null;
  /** Told one of the three forms of `value`. */
  onValueChange?: (value: string | null) => void;
  /** Name of the calendar button and of the calendar, e.g. "Chọn ngày". */
  pickerLabel: string;
  /** Labels of the calendar; Vietnamese by default. */
  calendarLabels?: Pick<
    ICalendarProps,
    | 'weekdayLabels'
    | 'formatMonthTitle'
    | 'formatDayLabel'
    | 'previousMonthLabel'
    | 'nextMonthLabel'
  >;
};

/**
 * Figma "Date Input": typed as dd/mm/yyyy (slashes added automatically), reported as ISO. A text
 * that is no real day is reported as typed, never as an empty box, and marks the field once it is
 * left.
 * The calendar button or Alt+Arrow Down opens the Figma "Calendar" under the field
 * (State=Open); picking a day fills the field and gives it the focus back.
 */
export const DateInput = ({
  value,
  defaultValue = null,
  onValueChange,
  pickerLabel,
  calendarLabels,
  min,
  max,
  'aria-invalid': isRefused,
  className,
  disabled,
  onBlur,
  onFocus,
  onKeyDown,
  ref,
  ...props
}: TDateInputProps) => {
  const calendarId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // The caller (e.g. react-hook-form) still receives the <input>.
  useImperativeHandle(ref, () => {
    if (!inputRef.current) throw new Error('Date input is not mounted');
    return inputRef.current;
  });
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [isEditing, setIsEditing] = useState(false);
  const { triggerRef, popupRef, isOpen, open, close } = usePopup<true>({
    side: 'bottom',
    align: 'end',
    returnFocusRef: inputRef,
  });
  const day = readIsoDate(current);
  const isUnreadable = !isEditing && Boolean(current) && day === null;

  const commit = (next: string | null) => {
    if (next !== current) setCurrent(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.altKey && event.key === 'ArrowDown') {
      event.preventDefault();
      open(true);
    }
    onKeyDown?.(event);
  };

  return (
    // The whole field anchors the calendar; presses inside it do not close the calendar.
    <div
      ref={triggerRef as RefObject<HTMLDivElement>}
      className={cn(groupStyles.group, styles.field, className)}
    >
      <input
        ref={inputRef}
        // The owner marks the field too, but cannot unmark a text that is no day.
        aria-invalid={isUnreadable ? true : isRefused}
        className={groupStyles.control}
        disabled={disabled}
        inputMode="numeric"
        onKeyDown={handleKeyDown}
        value={formatDayText(current)}
        onBlur={(event) => {
          setIsEditing(false);
          onBlur?.(event);
        }}
        onChange={(event) => {
          const masked = maskVnDateText(event.target.value);
          commit(masked === '' ? null : (parseVnDate(masked) ?? masked));
        }}
        onFocus={(event) => {
          setIsEditing(true);
          onFocus?.(event);
        }}
        {...props}
      />
      <button
        aria-controls={isOpen ? calendarId : undefined}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={pickerLabel}
        className={groupStyles.adornmentButton}
        disabled={disabled}
        onClick={() => (isOpen ? close(false) : open(true))}
        type="button"
      >
        <CalendarIcon />
      </button>
      {isOpen ? (
        <PopoverPanel ref={popupRef} id={calendarId} label={pickerLabel}>
          <Calendar
            autoFocus
            max={max}
            min={min}
            value={day}
            onValueChange={(iso) => {
              commit(iso);
              close(true);
            }}
            {...calendarLabels}
          />
        </PopoverPanel>
      ) : null}
    </div>
  );
};
