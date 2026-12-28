import { useEffect, useRef, useState } from 'react';

import type { ClipboardEvent } from 'react';

/** A box on one line drops line breaks from a paste: they are not text that was cut. */
const toOneLine = (text: string): string => text.replace(/[\r\n]+/g, '');

interface IPasteBefore {
  length: number;
  /** Characters the paste replaces; `null` for a box without a selection (`type="email"`). */
  replaced: number | null;
}

/** Whether the browser had to drop part of `pasted` to keep the box within its limit. */
const isPasteCut = (box: HTMLInputElement, pasted: string, before: IPasteBefore): boolean => {
  if (before.replaced === null) {
    // A cut always leaves the box full. An email box also drops the spaces around a paste: those
    // are not cut text.
    return box.value.length >= box.maxLength && !box.value.includes(pasted.trim());
  }
  // Counted, not read from the box: it may have dropped characters its rule does not take.
  return before.length - before.replaced + pasted.length > box.maxLength;
};

/**
 * A box with a length limit takes no more than that, and a paste the browser had to cut says so
 * (Finny FIN-01 NFR 8). `maxLength` on the input does the cutting; this counts, or compares the
 * box once the paste is in. A change of the text hides the note.
 */
export const usePasteCut = () => {
  const [isCut, setIsCut] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>): void => {
    const box = event.currentTarget;
    const pasted = toOneLine(event.clipboardData.getData('text'));
    if (box.readOnly || box.disabled || pasted === '') return;
    const { selectionStart, selectionEnd } = box;
    const before: IPasteBefore = {
      length: box.value.length,
      replaced:
        selectionStart === null || selectionEnd === null ? null : selectionEnd - selectionStart,
    };
    // The browser puts the text in after this handler: compare the box on the next task.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIsCut(isPasteCut(box, pasted, before)), 0);
  };

  const handleChange = (): void => setIsCut(false);

  return { isCut, handlePaste, handleChange };
};
