import styles from './date-range.module.css';
import { DayFilterField } from './day-filter-field';

/** `YYYY-MM-DD` days; `null` leaves that end open. */
export interface IDateRange {
  from: string | null;
  to: string | null;
}

interface IDateRangeProps {
  value: IDateRange;
  onValueChange: (value: IDateRange) => void;
  fromLabel: string;
  toLabel: string;
  /** Name of the calendar button of each box. */
  pickerLabel: string;
  /** The sentence under a box left with a text that is no day, from the label of the box. */
  invalidText: (label: string) => string;
}

/**
 * Two labelled date boxes side by side, "from" then "to" (the "Filters" row of the Figma file,
 * e.g. 823:12096). A day after "to" cannot start the range, nor a day before "from" end it. Only
 * real days are handed over: a text that is no day leaves that end open.
 */
export const DateRange = ({
  value,
  onValueChange,
  fromLabel,
  toLabel,
  pickerLabel,
  invalidText,
}: IDateRangeProps) => (
  <div className={styles.range}>
    <DayFilterField
      invalidText={invalidText}
      label={fromLabel}
      max={value.to ?? undefined}
      onValueChange={(from) => onValueChange({ ...value, from })}
      pickerLabel={pickerLabel}
      value={value.from}
    />
    <DayFilterField
      invalidText={invalidText}
      label={toLabel}
      min={value.from ?? undefined}
      onValueChange={(to) => onValueChange({ ...value, to })}
      pickerLabel={pickerLabel}
      value={value.to}
    />
  </div>
);
