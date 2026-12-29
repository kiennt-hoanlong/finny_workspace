/** The ids of a list, each once and without the blanks, in the order they first appear. */
export const uniqueIds = (ids: readonly (string | null)[]): string[] => [
  ...new Set(ids.filter((id): id is string => id !== null)),
];

/** The rows of a list of ids, in its order. An id without a row is left out. */
export const inOrderOf = <TRow extends { id: string }>(
  ids: readonly string[],
  rows: readonly TRow[],
): TRow[] => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
};
