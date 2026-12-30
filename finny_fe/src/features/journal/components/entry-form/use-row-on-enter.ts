import { useEffect, useRef } from 'react';

import type { KeyboardEvent } from 'react';

/** The cells of `body` that are typed in, row by row. What opens under a row has none. */
const listCells = (body: HTMLElement): HTMLElement[] => [
  ...body.querySelectorAll<HTMLElement>('td[data-editable]'),
];

/** An open list with no row to take: the cell is still being filled in. */
const isStillSearching = (box: HTMLInputElement): boolean =>
  box.getAttribute('aria-expanded') === 'true' && !box.hasAttribute('aria-activedescendant');

/**
 * UC 4.2 bước 4: Enter that ends the last cell of the last row adds a row, and goes on to the first
 * cell of that one. Goes on the `<tbody>`; `rowCount` is that of the rows typed in.
 *
 * `add` answers whether it added one. What was typed in the cell is in the form by then: the cell
 * hears of the key first.
 */
export const useRowOnEnter = (rowCount: number, add: () => boolean) => {
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const isRowDue = useRef(false);

  // After the cell just left has taken the focus back.
  useEffect(() => {
    if (!isRowDue.current || bodyRef.current === null) return;
    isRowDue.current = false;
    const row = listCells(bodyRef.current).at(-1)?.closest('tr');
    row?.querySelector<HTMLElement>('td[data-editable] button')?.focus();
  }, [rowCount]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTableSectionElement>): void => {
    const { target, currentTarget, nativeEvent } = event;
    if (event.key !== 'Enter' || nativeEvent.isComposing) return;
    if (!(target instanceof HTMLInputElement) || isStillSearching(target)) return;
    // `null` for the cell of the partner, which has closed by now for the dialogs it may open: a row
    // that ends there has no account yet, and the partner may bring one.
    const cell = target.closest('td');
    if (cell === null || cell !== listCells(currentTarget).at(-1)) return;
    // Enter in a box sends the form otherwise.
    event.preventDefault();
    isRowDue.current = add();
  };

  return { ref: bodyRef, onKeyDown: handleKeyDown };
};
