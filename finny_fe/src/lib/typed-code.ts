import { stripTypedCode } from './catalog-code';

import type { ChangeEvent } from 'react';

/** What a change typed into the box; `null` for a paste, a drop or a deletion. */
const getTypedText = (event: Event): string | null =>
  event instanceof InputEvent && !/^insertFrom(Paste|Drop)$/.test(event.inputType)
    ? event.data
    : null;

/**
 * The change of a code box (FIN-02 mục 2.3 dòng 15): takes what `pattern` refuses out of the text
 * just typed, which ends at the caret, and leaves the caret there. The rest of the box stays as it
 * is: a paste goes in whole and "Lưu" says what is wrong with it. Runs before the form reads the box.
 */
export const filterTypedCode = (event: ChangeEvent<HTMLInputElement>, pattern: RegExp): void => {
  const box = event.target;
  const typed = getTypedText(event.nativeEvent);
  const caret = box.selectionStart;
  if (!typed || caret === null) return;
  const before = box.value.slice(0, caret);
  const kept = stripTypedCode(typed, pattern);
  if (kept === typed || !before.endsWith(typed)) return;
  const start = before.slice(0, -typed.length) + kept;
  // Not `setRangeText`: React would not see it, and would miss the same character typed again.
  box.value = start + box.value.slice(caret);
  box.setSelectionRange(start.length, start.length);
};
