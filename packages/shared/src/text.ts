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

/** The length of a text as its column counts it: a letter outside the basic plane is one, not two. */
export const countCharacters = (text: string): number => [...text].length;
