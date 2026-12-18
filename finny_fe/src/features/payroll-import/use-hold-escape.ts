import { useEffect } from 'react';

/**
 * Keeps an open dialog open on Escape while `isHeld`: the dialog waits for a request it cannot
 * call back. The key is held back before the browser makes it a request to close: Chromium lets
 * a page refuse only a couple of those in a row, then closes the dialog anyway, behind React's
 * back. Same as the hook of the partner directory, which that feature keeps to itself.
 */
export const useHoldEscape = (isHeld: boolean): void => {
  useEffect(() => {
    if (!isHeld) return undefined;
    const holdEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') event.preventDefault();
    };
    document.addEventListener('keydown', holdEscape, true);
    return () => document.removeEventListener('keydown', holdEscape, true);
  }, [isHeld]);
};
