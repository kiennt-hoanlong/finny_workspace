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
