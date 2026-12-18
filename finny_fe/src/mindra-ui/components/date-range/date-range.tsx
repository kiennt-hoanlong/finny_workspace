import { useId } from 'react';

import { DateInput } from '../date-input';
import { Field, FieldLabel } from '../field';
import styles from './date-range.module.css';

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
}

/**
 * Two labelled date boxes side by side, "from" then "to" (the "Filters" row of the Figma file,
 * e.g. 823:12096). A day after "to" cannot start the range, nor a day before "from" end it.
 */
export const DateRange = ({
  value,
  onValueChange,
  fromLabel,
  toLabel,
  pickerLabel,
}: IDateRangeProps) => {
  const id = useId();

  return (
    <div className={styles.range}>
      <Field>
        <FieldLabel htmlFor={`${id}-from`}>{fromLabel}</FieldLabel>
        <DateInput
          id={`${id}-from`}
          max={value.to ?? undefined}
          onValueChange={(from) => onValueChange({ ...value, from })}
          pickerLabel={pickerLabel}
          value={value.from}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-to`}>{toLabel}</FieldLabel>
        <DateInput
          id={`${id}-to`}
          min={value.from ?? undefined}
          onValueChange={(to) => onValueChange({ ...value, to })}
          pickerLabel={pickerLabel}
          value={value.to}
        />
      </Field>
    </div>
  );
};
