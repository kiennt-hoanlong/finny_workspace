import { normalizeSearchText } from '../../utils';

/**
 * Index one step away from `from` among `length` items, wrapping around both ends. With
 * nothing focused yet (`from` = -1), stepping forward gives the first item, back the last.
 */
export const getWrappedIndex = (from: number, step: 1 | -1, length: number): number => {
  if (from < 0) return step === 1 ? 0 : length - 1;
  return (from + step + length) % length;
};

/**
 * Typeahead: the next item after `from` whose label starts with `letter` (accents and case
 * ignored), wrapping around; `from` itself when none does.
 */
export const findTypeaheadIndex = (labels: string[], from: number, letter: string): number => {
  const needle = normalizeSearchText(letter);
  const order = labels.map((_, offset) => (from + 1 + offset) % labels.length);
  return order.find((index) => normalizeSearchText(labels[index] ?? '').startsWith(needle)) ?? from;
};
