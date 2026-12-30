/** "Kỳ 07/2025 đã khóa" after a colon, or in the middle of a sentence: "kỳ 07/2025 đã khóa". */
export const toInSentence = (text: string): string =>
  text.charAt(0).toLocaleLowerCase('vi') + text.slice(1);

/** The other way round, for the words that open a sentence of their own. */
export const toOwnSentence = (text: string): string =>
  text.charAt(0).toLocaleUpperCase('vi') + text.slice(1);
