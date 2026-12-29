import { useId, useState } from 'react';

import { useDayFilter } from '../../hooks';
import { DateInput } from '../date-input';
import { Field, FieldError, FieldLabel } from '../field';

import type { TDayFilter } from '../../hooks';

interface IDayFilterBoxProps {
  /** The state of the box, of `useDayFilter`, for an owner that clears it too. */
  filter: Pick<TDayFilter, 'box' | 'hasDraft'>;
  label: string;
  /** The label only names the box, which shows it as its placeholder, as in a toolbar. */
  isLabelHidden?: boolean;
  /** The sentence under the box left with a text that is no day, from the label of the box. */
  invalidText: (label: string) => string;
  /** Name of the calendar button. */
  pickerLabel: string;
  min?: string;
  max?: string;
  className?: string;
}

type TDayFilterFieldProps = Omit<IDayFilterBoxProps, 'filter'> & {
  /** The day the list is filtered by, `YYYY-MM-DD`; `null` for none. */
  value: string | null;
  /** Told a real day or `null`, never a text that is no day. */
  onValueChange: (day: string | null) => void;
};

/** `DayFilterField` whose state the owner holds. */
export const DayFilterBox = ({
  filter: { box, hasDraft },
  label,
  isLabelHidden = false,
  invalidText,
  className,
  ...calendar
}: IDayFilterBoxProps) => {
  const id = useId();
  const errorId = `${id}-error`;
  // Kept here, not with the text: a panel closed on the box never tells it was left, and opens again
  // with a box nobody is typing in.
  const [isEditing, setIsEditing] = useState(false);
  const isUnreadable = hasDraft && !isEditing;

  return (
    <Field className={className}>
      {isLabelHidden ? null : <FieldLabel htmlFor={id}>{label}</FieldLabel>}
      <DateInput
        {...calendar}
        {...box}
        aria-describedby={isUnreadable ? errorId : undefined}
        aria-label={isLabelHidden ? label : undefined}
        id={id}
        onBlur={() => setIsEditing(false)}
        onFocus={() => setIsEditing(true)}
        placeholder={isLabelHidden ? label : undefined}
      />
      <FieldError id={errorId}>{isUnreadable ? invalidText(label) : undefined}</FieldError>
    </Field>
  );
};

/**
 * One date box of a filter. It filters as it is typed in; a text that is no real day stays in the
 * box, filters nothing, and is told under the box once it is left.
 */
export const DayFilterField = ({ value, onValueChange, ...box }: TDayFilterFieldProps) => (
  <DayFilterBox {...box} filter={useDayFilter({ day: value, onDayChange: onValueChange })} />
);
