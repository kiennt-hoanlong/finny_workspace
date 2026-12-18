import type { KeyboardEvent } from 'react';

import type { ILookupOption } from '@mindra-ui';

/** What a picker shows of the row chosen while its list is closed: "331 · Phải trả cho người bán". */
export const formatCodeAndName = ({ code, name }: Pick<ILookupOption, 'code' | 'name'>): string =>
  `${code} · ${name}`;

/**
 * Enter in an open list that has no row to take (still loading, or nothing found) would send the
 * form around the picker. The lookup has taken Enter itself when a row was there.
 */
export const keepEnterInOpenList = (event: KeyboardEvent<HTMLInputElement>): void => {
  const isOpen = event.currentTarget.getAttribute('aria-expanded') === 'true';
  if (event.key === 'Enter' && isOpen && !event.defaultPrevented) event.preventDefault();
};
