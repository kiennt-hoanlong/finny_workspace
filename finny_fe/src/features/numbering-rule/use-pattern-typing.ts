import { useState } from 'react';

import { NUMBERING_SEPARATORS, parseNumberingPattern } from '@finny/shared';

import { appendNumberingPieces } from './numbering-view';
import { findTypedRepeat, getSettledText, readTypedPattern } from './typed-pattern';

import type { ENumberingPart, TNumberingPiece } from '@finny/shared';

/** The text in the box, the pattern before it, and the pattern given with it read. */
interface ITyping {
  text: string;
  base: string;
  given: string;
}

const isSeparator = (text: string): boolean =>
  (NUMBERING_SEPARATORS as readonly string[]).includes(text);

/**
 * What is typed or pasted into "Mẫu số" (4.17 bước 3, 4; 5h). A part twice is refused as it goes in.
 * Text not yet turned into chips already counts in the pattern, so "Lưu" checks it too.
 */
export const usePatternTyping = (value: string, onChange: (pattern: string) => void) => {
  const [typing, setTyping] = useState<ITyping>({ text: '', base: value, given: value });
  const [repeated, setRepeated] = useState<ENumberingPart | null>(null);
  // A pattern set from outside, such as a suggested way, takes the place of what was being typed.
  const isTyping = typing.text !== '' && typing.given === value;
  const base = isTyping ? typing.base : value;
  const text = isTyping ? typing.text : '';
  const pieces = parseNumberingPattern(base) ?? [];

  const write = (nextBase: string, nextText: string): void => {
    const pending = readTypedPattern(nextText, parseNumberingPattern(nextBase) ?? []) ?? [];
    const given = appendNumberingPieces(nextBase, pending);
    setTyping({ text: nextText, base: nextBase, given });
    if (given !== value) onChange(given);
  };
  /** Turns `added` into chips after `before`, unless a part would stand twice (5h). */
  const append = (before: string, added: readonly TNumberingPiece[]): void => {
    const part = findTypedRepeat(parseNumberingPattern(before) ?? [], added);
    setRepeated(part ?? null);
    if (part === undefined) write(appendNumberingPieces(before, added), '');
  };

  const type = (nextText: string, isPasted: boolean): void => {
    if (isSeparator(nextText)) {
      append(base, [{ kind: 'separator', text: nextText }]);
      return;
    }
    const added = readTypedPattern(isPasted ? nextText : getSettledText(nextText), pieces);
    if (isPasted && added) {
      append(base, added);
      return;
    }
    const part = findTypedRepeat(pieces, added ?? []);
    setRepeated(part ?? null);
    if (part === undefined) write(base, nextText);
  };
  const commit = (): void => {
    const added = readTypedPattern(text, pieces);
    if (text !== '' && added) append(base, added);
  };
  const remove = (index: number): void => {
    setRepeated(null);
    const kept = pieces.filter((_, position) => position !== index);
    write(appendNumberingPieces('', kept), text);
  };

  return {
    /** The chips: the pattern without the text still in the box. */
    pieces,
    /** The pieces of the whole pattern, the text in the box included. */
    allPieces: parseNumberingPattern(value) ?? [],
    text,
    repeated,
    type,
    commit,
    insert: (piece: TNumberingPiece): void => append(value, [piece]),
    remove,
  };
};
