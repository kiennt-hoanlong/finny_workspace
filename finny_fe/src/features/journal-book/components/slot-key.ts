import type { ComponentType } from 'react';

import type { IEntrySlotProps } from './entry-detail-slots';

const keys = new WeakMap<ComponentType<IEntrySlotProps>, string>();
let issued = 0;

/**
 * The key of a piece plugged into a list of the page of an entry: one per piece, the same on every
 * render, since a list holds each piece once.
 */
export const slotKey = (piece: ComponentType<IEntrySlotProps>): string => {
  const known = keys.get(piece);
  if (known !== undefined) return known;
  issued += 1;
  const key = `slot-${issued}`;
  keys.set(piece, key);
  return key;
};
