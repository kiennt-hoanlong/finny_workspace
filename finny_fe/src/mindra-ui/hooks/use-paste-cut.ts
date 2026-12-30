import { useCallback, useEffect, useRef, useState } from 'react';

import type { ClipboardEvent } from 'react';

/**
 * What a box on one line takes of a text: the line breaks at its end are dropped, and are not text
 * that was cut; each of the others becomes a space, and counts.
 */
const toOneLine = (text: string): string =>
  text.replace(/[\r\n]+$/, '').replace(/\r\n|\r|\n/g, ' ');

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
 * Text that reaches the box in one go without a paste: dropped, or put in by the keyboard of a
 * phone or by a tool. A single character is typing, which only stops at the limit.
 */
const readInsertedText = ({ inputType, data }: InputEvent): string | null => {
  if (data === null) return null;
  if (inputType === 'insertFromDrop') return data;
  return inputType === 'insertText' && Array.from(data).length > 1 ? data : null;
};

/**
 * A box with a length limit takes no more than that, and a paste the browser had to cut says so
 * (Finny FIN-01 NFR 8). `maxLength` on the input does the cutting; this counts, or compares the
 * box once the paste is in. A change of the text hides the note. `watchInserts`, the ref of an
 * element around the box, tells the same of text that comes in one go without a paste.
 */
export const usePasteCut = () => {
  const [isCut, setIsCut] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const checkText = useCallback((box: HTMLInputElement, text: string): void => {
    const pasted = toOneLine(text);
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
  }, []);

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>): void =>
    checkText(event.currentTarget, event.clipboardData.getData('text'));

  // Listened to by hand: `onBeforeInput` of React is another event, without the kind of input.
  const watchInserts = useCallback(
    (around: HTMLElement | null) => {
      const handleInsert = (event: InputEvent): void => {
        const text = readInsertedText(event);
        if (text !== null && event.target instanceof HTMLInputElement)
          checkText(event.target, text);
      };
      around?.addEventListener('beforeinput', handleInsert);
      return () => around?.removeEventListener('beforeinput', handleInsert);
    },
    [checkText],
  );

  const handleChange = (): void => setIsCut(false);

  return { isCut, handlePaste, handleChange, watchInserts };
};
