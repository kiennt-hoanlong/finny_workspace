import { useState } from 'react';

import { readIsoDate } from '../utils';

interface IDayFilterOptions {
  /** The day the list is filtered by; `null` for none. */
  day: string | null;
  /** Told a real day or `null`, never a text that is no day. */
  onDayChange: (day: string | null) => void;
}

/**
 * A date box that filters as it is typed in. A text that is no real day stays in the box and
 * filters nothing: the owner (an address, a query) only ever gets a real day or `null`.
 */
export const useDayFilter = ({ day, onDayChange }: IDayFilterOptions) => {
  const [draft, setDraft] = useState<string | null>(null);
  const [lastDay, setLastDay] = useState(day);

  // A day set from outside (the back button, a link) replaces the text left in the box.
  if (day !== lastDay) {
    setLastDay(day);
    if (day !== null) setDraft(null);
  }

  return {
    /** For the `DateInput`. */
    box: {
      value: draft ?? day,
      onValueChange: (value: string | null): void => {
        const typed = readIsoDate(value);
        setDraft(typed === null ? value : null);
        if (typed !== day) onDayChange(typed);
      },
    },
    /** The box holds a text that is no day. */
    hasDraft: draft !== null,
    /** Drops that text: the box shows the day of the list again. */
    dropDraft: () => setDraft(null),
  };
};

export type TDayFilter = ReturnType<typeof useDayFilter>;
