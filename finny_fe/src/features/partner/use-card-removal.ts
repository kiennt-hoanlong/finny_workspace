import { useRef, useState } from 'react';

import { flushSync } from 'react-dom';

/**
 * "Xóa" of an item that a card of the partner page lists (UC 4.3 steps 5 and 7): the item asked
 * about, and the title of the card. As its dialog closes, the focus goes back to the button that
 * opened it. That one is gone once the item is, taken off here or by someone else while the dialog
 * stood open; the title then takes the focus instead of the page.
 */
export const useCardRemoval = <TItem extends string | object>() => {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [removing, setRemoving] = useState<TItem | null>(null);

  const close = (): void => {
    flushSync(() => setRemoving(null));
    if (document.activeElement === document.body) titleRef.current?.focus();
  };

  return { titleRef, removing, ask: (item: TItem): void => setRemoving(item), close };
};
