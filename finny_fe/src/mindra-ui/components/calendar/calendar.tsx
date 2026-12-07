import { useLayoutEffect, useRef, useState } from 'react';

import { ChevronLeftIcon, ChevronRightIcon } from '../../icons';
import { cn } from '../../utils';
import { IconButton } from '../icon-button';
import {
  addMonths,
  clampIsoDate,
  getMonthOf,
  getMonthWeeks,
  getNextFocusDate,
  getTodayIso,
} from './calendar-month';
import styles from './calendar.module.css';

import type { KeyboardEvent } from 'react';

const VI_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const VI_DAY_LABEL = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const formatViMonthTitle = (year: number, month: number) => `Tháng ${month}, ${year}`;
const formatViDayLabel = (iso: string) => VI_DAY_LABEL.format(new Date(`${iso}T00:00:00Z`));

export interface ICalendarProps {
  /** Selected day, ISO `YYYY-MM-DD`, or null. */
  value?: string | null;
  onValueChange?: (value: string) => void;
  /** Earliest and latest days that can be picked (ISO). */
  min?: string;
  max?: string;
  /** Focuses the selected day (or today) on mount, e.g. when a Date Input opens the calendar. */
  autoFocus?: boolean;
  /** Today, ISO; the user's local day by default. */
  today?: string;
  /** Monday first; Vietnamese by default ("T2" … "CN"). */
  weekdayLabels?: string[];
  formatMonthTitle?: (year: number, month: number) => string;
  /** Name read for a day; Vietnamese by default ("Thứ Ba, 15 tháng 12, 2026"). */
  formatDayLabel?: (iso: string) => string;
  previousMonthLabel?: string;
  nextMonthLabel?: string;
  className?: string;
}

/**
 * Figma "Calendar": one month, weeks from Monday. The selected day is primary, today accent,
 * days of the months around it muted. Keyboard per the WAI-ARIA date picker grid.
 */
export const Calendar = ({
  value = null,
  onValueChange,
  min,
  max,
  autoFocus = false,
  today: todayProp,
  weekdayLabels = VI_WEEKDAYS,
  formatMonthTitle = formatViMonthTitle,
  formatDayLabel = formatViDayLabel,
  previousMonthLabel = 'Tháng trước',
  nextMonthLabel = 'Tháng sau',
  className,
}: ICalendarProps) => {
  const [localToday] = useState(getTodayIso);
  const today = todayProp ?? localToday;
  const [focusedDate, setFocusedDate] = useState(() => clampIsoDate(value ?? today, min, max));
  // A value changed from outside (typed in a Date Input, a controlled calendar) shows its month.
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    if (value) setFocusedDate(clampIsoDate(value, min, max));
  }
  const gridRef = useRef<HTMLTableElement>(null);
  // Set by the keyboard and autoFocus: move the real focus to the focused day after render.
  const shouldFocusDayRef = useRef(autoFocus);

  useLayoutEffect(() => {
    if (!shouldFocusDayRef.current) return;
    shouldFocusDayRef.current = false;
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-date="${focusedDate}"]`)
      // Runs before the popup is positioned: never scroll the page to its first place.
      ?.focus({ preventScroll: true });
  }, [focusedDate]);

  const { year, month } = getMonthOf(focusedDate);
  const title = formatMonthTitle(year, month);
  const isOutOfRange = (iso: string) =>
    (min !== undefined && iso < min) || (max !== undefined && iso > max);

  const pick = (iso: string) => {
    if (isOutOfRange(iso)) return;
    setFocusedDate(iso);
    onValueChange?.(iso);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(focusedDate);
      return;
    }
    const next = getNextFocusDate(focusedDate, event.key, event.shiftKey);
    if (next === undefined) return;
    event.preventDefault();
    shouldFocusDayRef.current = true;
    setFocusedDate(clampIsoDate(next, min, max));
  };

  return (
    <div className={cn(styles.calendar, className)}>
      <div className={styles.header}>
        <IconButton
          aria-label={previousMonthLabel}
          onClick={() => setFocusedDate(clampIsoDate(addMonths(focusedDate, -1), min, max))}
          size="sm"
          variant="outline"
        >
          <ChevronLeftIcon />
        </IconButton>
        <span aria-live="polite" className={styles.title}>
          {title}
        </span>
        <IconButton
          aria-label={nextMonthLabel}
          onClick={() => setFocusedDate(clampIsoDate(addMonths(focusedDate, 1), min, max))}
          size="sm"
          variant="outline"
        >
          <ChevronRightIcon />
        </IconButton>
      </div>
      <table
        ref={gridRef}
        aria-label={title}
        className={styles.grid}
        onKeyDown={handleKeyDown}
        role="grid"
      >
        <thead>
          <tr>
            {weekdayLabels.map((weekday, column) => (
              // Labels may repeat (narrow "T", "S"); the column is the identity.
              // eslint-disable-next-line react/no-array-index-key
              <th key={column} className={styles.weekday} scope="col">
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {getMonthWeeks(year, month).map((week) => (
            <tr key={week[0]}>
              {week.map((iso) => (
                <td
                  key={iso}
                  aria-current={iso === today ? 'date' : undefined}
                  aria-disabled={isOutOfRange(iso) || undefined}
                  aria-label={formatDayLabel(iso)}
                  aria-selected={iso === value}
                  data-date={iso}
                  onClick={() => pick(iso)}
                  // A locked day does not take the focus away from the focused day.
                  onMouseDown={(event) => isOutOfRange(iso) && event.preventDefault()}
                  role="gridcell"
                  tabIndex={iso === focusedDate ? 0 : -1}
                  className={cn(
                    styles.day,
                    getMonthOf(iso).month !== month && styles.outside,
                    iso === today && styles.today,
                    iso === value && styles.selected,
                  )}
                >
                  {Number(iso.slice(8))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
