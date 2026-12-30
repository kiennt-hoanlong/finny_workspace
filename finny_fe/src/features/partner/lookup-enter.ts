import type { KeyboardEvent } from 'react';

/**
 * Enter in an open list that has no row to take (it is still being read, or nothing matches) would
 * send the form. The lookup has taken Enter itself when a row was there.
 */
export const holdEnterOfOpenList = (event: KeyboardEvent<HTMLInputElement>): void => {
  const isOpen = event.currentTarget.getAttribute('aria-expanded') === 'true';
  if (event.key === 'Enter' && isOpen && !event.defaultPrevented) event.preventDefault();
};
