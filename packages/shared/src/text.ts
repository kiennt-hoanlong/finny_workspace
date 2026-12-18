/**
 * The form in which text is compared when searching: no diacritics, lower case, spaces collapsed.
 * "Tổ  chức" and "to chuc" are the same words.
 */
export const foldSearchText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .trim()
    .replace(/\s+/g, ' ');
