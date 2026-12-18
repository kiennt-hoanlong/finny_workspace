import { useEffect, useEffectEvent, useState } from 'react';

import { GENERAL_JOURNAL_SEARCH_MAX_LENGTH } from '@finny/shared';

import { Input } from '@mindra-ui';

import { BOOK_SEARCH_DEBOUNCE_MS } from '../search-params';

interface IBookSearchInputProps {
  /** The search the address holds. */
  value: string;
  /** Told the text once typing pauses, or at once when the box is left. */
  onSearch: (text: string) => void;
  /** Names the box, and stands in it while it is empty. */
  label: string;
  className?: string;
}

/**
 * The search box of a book. The text shows at once; the address, and with it the request, follows
 * once typing pauses. A search changed elsewhere ("Bỏ lọc", the back button) refills the box.
 */
export const BookSearchInput = ({ value, onSearch, label, className }: IBookSearchInputProps) => {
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
    }, BOOK_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, value]);

  // Once the address holds the text, the effect above clears the pending timer and sets no new one.
  const searchNow = (): void => {
    if (text !== value) onSearch(text);
  };

  return (
    <Input
      aria-label={label}
      className={className}
      maxLength={GENERAL_JOURNAL_SEARCH_MAX_LENGTH}
      onBlur={searchNow}
      onChange={(event) => setText(event.target.value)}
      placeholder={label}
      type="search"
      value={text}
    />
  );
};
