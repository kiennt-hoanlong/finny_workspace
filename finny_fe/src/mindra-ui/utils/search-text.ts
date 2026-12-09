/** Lower case, no Vietnamese accents (đ → d), single spaces: `Tiền Đặt Cọc` → `tien dat coc`. */
export const normalizeSearchText = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replaceAll('đ', 'd')
    .replace(/\s+/g, ' ')
    .trim();

export interface ICodeNameItem {
  code: string;
  name: string;
}

/** Lookup search: the code starts with the query, or the name contains it. */
export const matchesCodeOrName = (item: ICodeNameItem, query: string): boolean => {
  const needle = normalizeSearchText(query);
  if (!needle) return true;
  return (
    normalizeSearchText(item.code).startsWith(needle) ||
    normalizeSearchText(item.name).includes(needle)
  );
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
