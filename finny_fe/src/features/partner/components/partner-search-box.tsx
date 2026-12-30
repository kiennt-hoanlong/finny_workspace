import { useEffect, useState } from 'react';

import { PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';

import { Input } from '@mindra-ui';

import { PARTNER_SEARCH_DEBOUNCE_MS } from '../search-params';

interface IPartnerSearchBoxProps {
  /** The search the list shows, from the URL. */
  q: string;
  /** The setter of the URL state: a change goes back to page 1. */
  onSearch: (change: { q: string | null; page: null }) => unknown;
  label: string;
  className?: string;
}

/**
 * Search box of a list whose search lives in the URL. The text shows at once; the URL, and with it
 * the request, follows once typing pauses, or at once when the box is left. A search changed
 * elsewhere (clear filters, back button) refills the box.
 */
export const PartnerSearchBox = ({ q, onSearch, label, className }: IPartnerSearchBoxProps) => {
  const [text, setText] = useState(q);
  const [shownQ, setShownQ] = useState(q);

  if (q !== shownQ) {
    setShownQ(q);
    setText(q);
  }

  useEffect(() => {
    if (text === q) return undefined;
    const timer = window.setTimeout(() => {
      onSearch({ q: text || null, page: null });
    }, PARTNER_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, q, onSearch]);

  // Once `q` is the text, the effect above clears the pending timer and sets no new one.
  const searchNow = (): void => {
    if (text !== q) onSearch({ q: text || null, page: null });
  };

  return (
    <Input
      aria-label={label}
      className={className}
      maxLength={PARTNER_SEARCH_MAX_LENGTH}
      onBlur={searchNow}
      onChange={(event) => setText(event.target.value)}
      placeholder={label}
      type="search"
      value={text}
    />
  );
};
