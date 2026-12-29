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

/** What a number box takes of a text (FIN-01 mục 6 dòng 22 c). */
export const keepDigits = (text: string): string => text.replace(/\D/g, '');

/**
 * The change of a number box: anything but digits goes, typed or pasted, and the caret stays after
 * what was put in. Runs before the form reads the box. The box takes `max` digits, and no
 * `maxLength` of its own: the browser would count the spaces of a paste and drop digits for them.
 */
export const filterDigits = (event: ChangeEvent<HTMLInputElement>, max: number): void => {
  const box = event.target;
  const digits = keepDigits(box.value).slice(0, max);
  if (digits === box.value) return;
  const before = keepDigits(box.value.slice(0, box.selectionStart ?? undefined));
  const caret = Math.min(before.length, max);
  box.value = digits;
  box.setSelectionRange(caret, caret);
};
