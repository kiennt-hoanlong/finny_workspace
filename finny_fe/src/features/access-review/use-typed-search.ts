import { useEffect, useState } from 'react';

import { SEARCH_DEBOUNCE_MS } from './config';

/**
 * The text of a search box. It shows at once; the URL, and with it the request, follows once typing
 * pauses. A search changed elsewhere (back button) refills the box.
 */
export const useTypedSearch = (searched: string, search: (text: string) => void) => {
  const [text, setText] = useState(searched);
  const [shown, setShown] = useState(searched);

  if (searched !== shown) {
    setShown(searched);
    setText(searched);
  }

  useEffect(() => {
    if (text === searched) return undefined;
    const timer = window.setTimeout(() => search(text), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, searched, search]);

  return { text, setText };
};
