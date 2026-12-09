import { useId, useRef, useState } from 'react';

import { useControllableState, usePopup } from '../../hooks';
import { CalendarIcon } from '../../icons';
import { cn, formatIsoAsVnDate, maskVnDateText, parseVnDate } from '../../utils';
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
  /** ISO date `YYYY-MM-DD`, or null. */
  value?: string | null;
  defaultValue?: string | null;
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
 * Figma "Date Input": typed as dd/mm/yyyy (slashes added automatically), reported as ISO.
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
  className,
  disabled,
  onBlur,
  onFocus,
  onKeyDown,
  ...props
}: TDateInputProps) => {
  const calendarId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [draft, setDraft] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const { triggerRef, popupRef, isOpen, open, close } = usePopup<true>({
    side: 'bottom',
    align: 'end',
    returnFocusRef: inputRef,
  });
  const text = draft ?? (current ? formatIsoAsVnDate(current) : '');
  const isInvalid = !isEditing && text !== '' && parseVnDate(text) === null;

  const commit = (iso: string | null) => {
    if (iso !== current) setCurrent(iso);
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
        aria-invalid={isInvalid || undefined}
        className={groupStyles.control}
        disabled={disabled}
        inputMode="numeric"
        onKeyDown={handleKeyDown}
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
            value={current}
            onValueChange={(iso) => {
              setDraft(null);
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
