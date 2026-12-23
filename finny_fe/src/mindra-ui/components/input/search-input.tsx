import { useEffect, useEffectEvent, useState } from 'react';

import { LimitedInput } from './limited-input';

import type { ReactNode } from 'react';

/** How long typing has to pause before the search follows. */
export const SEARCH_DEBOUNCE_MS = 300;

interface ISearchInputProps {
  /** The search in force, kept by the caller (in the address, say). */
  value: string;
  /** Told the text once typing pauses. */
  onSearch: (text: string) => void;
  /** Names the box, and stands in it while it is empty. */
  label: string;
  maxLength: number;
  /** What to say under the box when a paste was cut. */
  cutNote: ReactNode;
  className?: string;
}

/**
 * The search box of a list. The text shows at once; the search follows once typing pauses. A search
 * changed elsewhere (the back button) refills the box.
 */
export const SearchInput = ({
  value,
  onSearch,
  label,
  maxLength,
  cutNote,
  className,
}: ISearchInputProps) => {
  const [text, setText] = useState(value);
  const [shownValue, setShownValue] = useState(value);
  const search = useEffectEvent(onSearch);

  if (value !== shownValue) {
    setShownValue(value);
    setText(value);
  }

  useEffect(() => {
    if (text === value) return undefined;
    const timer = window.setTimeout(() => {
      search(text);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, value]);

  return (
    <LimitedInput
      aria-label={label}
      cutNote={cutNote}
      maxLength={maxLength}
      onChange={(event) => setText(event.target.value)}
      placeholder={label}
      type="search"
      value={text}
      wrapperClassName={className}
    />
  );
};
