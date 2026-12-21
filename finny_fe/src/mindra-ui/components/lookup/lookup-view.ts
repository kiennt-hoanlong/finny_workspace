import { matchesCodeOrName } from '../../utils';

export interface ILookupOption {
  /** Value reported to the form (e.g. an id). */
  value: string;
  /** Shown in the field once selected, first column of the menu (e.g. account number). */
  code: string;
  name: string;
  /** Shown between the code and the name when the lookup has `detailLabel` (e.g. a SWIFT code). */
  detail?: string;
  /**
   * The label of the group the option belongs to, e.g. "Gợi ý". A heading is drawn above the first
   * option of each group; options without one follow under no heading.
   */
  group?: string;
}

export type TLookupFilter = (option: ILookupOption, query: string) => boolean;

/** How well an option matches the typed query: lower comes first. */
export type TLookupRank = (option: ILookupOption, query: string) => number;

/**
 * Options shown for the typed query; all of them when nothing is typed. With `rank`, the best
 * matches come first, and matches of the same rank keep the order of `options`.
 */
export const getVisibleOptions = (
  options: ILookupOption[],
  query: string | null,
  filter: TLookupFilter = matchesCodeOrName,
  rank?: TLookupRank,
): ILookupOption[] => {
  if (!query) return options;
  const matches = options.filter((option) => filter(option, query));
  // `filter` made a new array, so sorting it in place touches nothing of the caller's.
  return rank ? matches.sort((a, b) => rank(a, query) - rank(b, query)) : matches;
};

/** Next highlighted row for ArrowDown (+1) / ArrowUp (-1), wrapping around. */
export const getNextActiveIndex = (index: number, step: 1 | -1, count: number): number =>
  count === 0 ? 0 : (index + step + count) % count;
