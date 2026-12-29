import { useState } from 'react';

import { getEntryLineSlots } from './entry-input';

import type { TEntryFormValues } from '../../form-schemas';

/** The entry as the form shows it. */
interface IShownEntry {
  values: TEntryFormValues;
  /** The document number on screen. */
  documentNumber: string;
  /** Of the rows of the way chosen, in order: a row keeps its own while others come and go. */
  rowKeys: string[];
}

/**
 * The entry a save was refused for, as it was sent: what is said of it quotes what was refused, not
 * what is typed since. `slots` tells where its lines are now, on row -1 for one taken away.
 */
export const useRefusedEntry = (error: unknown, shown: IShownEntry) => {
  // The boxes wait while a save is under way: when its answer comes they show what was sent.
  const [refused, setRefused] = useState({ error, ...shown });
  if (refused.error !== error) setRefused({ error, ...shown });

  const { values, documentNumber, rowKeys } = refused;
  const slots = getEntryLineSlots(values).map((slot) => {
    const key = rowKeys[slot.row];
    return { ...slot, row: key === undefined ? -1 : shown.rowKeys.indexOf(key) };
  });
  return { values, documentNumber, slots };
};
