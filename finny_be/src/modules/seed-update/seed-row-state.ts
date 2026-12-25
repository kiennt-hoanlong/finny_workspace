/**
 * Whether a preloaded row still is as it was loaded (`OLD`), already is as it should be (`NEW`), or
 * is neither (`EDITED`): a user changed it, wholly or in part, and the whole row stays theirs. Only
 * the cells a step changes are looked at, those of `after`; a cell is a plain value, or `null`.
 */
export type TSeedRowState = 'OLD' | 'NEW' | 'EDITED';

type TCell = string | number | boolean | null;

export const getSeedRowState = <TName extends string>(
  current: Readonly<Record<NoInfer<TName>, TCell>>,
  before: Readonly<Record<NoInfer<TName>, TCell>>,
  after: Readonly<Record<TName, TCell>>,
): TSeedRowState => {
  const names = Object.keys(after) as TName[];
  if (names.every((name) => current[name] === after[name])) return 'NEW';
  return names.every((name) => current[name] === before[name]) ? 'OLD' : 'EDITED';
};
