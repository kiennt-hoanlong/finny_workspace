/** The ids of a list, each once and without the blanks, in the order they first appear. */
export const uniqueIds = (ids: readonly (string | null)[]): string[] => [
  ...new Set(ids.filter((id): id is string => id !== null)),
];
