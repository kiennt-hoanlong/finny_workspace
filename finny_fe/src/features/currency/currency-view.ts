/**
 * QT-93 b: the row selected once one is deleted, the row above it, or the one below when it was
 * the first; `null` when the list is left empty.
 */
export const getKeyAfterDelete = (keys: readonly string[], deleted: string): string | null => {
  const place = keys.indexOf(deleted);
  if (place < 0) return null;
  return keys[place - 1] ?? keys[place + 1] ?? null;
};
