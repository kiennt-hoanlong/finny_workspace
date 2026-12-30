import { useEffect, useRef } from 'react';

import type { RefObject } from 'react';

/**
 * Gives the focus to a list once the row `id`, just dealt with in it, has left it. The card of the
 * row took the focus along, and the keyboard would start again from the top of the page. A focus
 * the user has moved in the meantime, or that a message has taken, stays where it is.
 *
 * The list comes without the row a moment after the write is over, and later still when the row was
 * the last of its page: `rows` is undefined while no list is shown.
 */
export const useFocusAfterRowLeft = (
  id: string | undefined,
  rows: readonly { id: string }[] | undefined,
): RefObject<HTMLDivElement | null> => {
  const listRef = useRef<HTMLDivElement>(null);
  const isGone = id !== undefined && rows !== undefined && !rows.some((row) => row.id === id);

  useEffect(() => {
    if (!isGone || document.activeElement !== document.body) return;
    listRef.current?.focus({ preventScroll: true });
  }, [isGone]);

  return listRef;
};
