/**
 * FIN-02 mục 2.3 dòng 15: a code box takes only the characters its rule allows as they are typed.
 * `pattern` is the whole-code rule (such as `PROJECT_CODE_PATTERN`), tested one character at a
 * time, so a typed character outside it, or a mark an input method adds, is dropped.
 */
export const stripTypedCode = (value: string, pattern: RegExp): string =>
  Array.from(value)
    .filter((character) => pattern.test(character))
    .join('');
