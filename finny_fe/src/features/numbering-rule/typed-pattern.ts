import {
  ENumberingPart,
  isNumberingFullYear,
  isNumberingMonth,
  NUMBERING_SEPARATORS,
  NUMBERING_SEQ_LENGTH_MAX,
  NUMBERING_SEQ_LENGTH_MIN,
  parseNumberingPattern,
  readNumberingDateGroup,
} from '@finny/shared';

import { findRepeatedPart, getPatternParts } from './numbering-view';

import type { TNumberingPiece } from '@finny/shared';

const { Month, Prefix, Sequence, ShortYear, Year } = ENumberingPart;

/** What was read before a group of digits: whether a year is there, and the last one written. */
interface IYearRead {
  hasYear: boolean;
  written: string | null;
}

/** The last digits are the sequence, unless they are a year: the first one, or the same again. */
const isYearGroup = (digits: string, { written }: IYearRead, isLast: boolean): boolean =>
  isNumberingFullYear(digits) && (!isLast || written === null || written === digits);

const readDigits = (digits: string, year: IYearRead, isLast: boolean): ENumberingPart[] | null => {
  if (isYearGroup(digits, year, isLast)) return [Year];
  if (digits.length === 2 && year.hasYear && isNumberingMonth(digits)) return [Month];
  if (digits.length === 2 || !isLast) return readNumberingDateGroup(digits)?.pieces ?? null;
  const isSequence =
    digits.length >= NUMBERING_SEQ_LENGTH_MIN && digits.length <= NUMBERING_SEQ_LENGTH_MAX;
  return isSequence ? [Sequence] : null;
};

interface IReading {
  pieces: TNumberingPiece[];
  /** The last full year written out. */
  written: string | null;
}

/** Reads one more group of the text; `null` when it cannot be read. */
const readGroup = (
  { pieces, written }: IReading,
  group: string,
  base: readonly TNumberingPiece[],
  isLast: boolean,
): IReading | null => {
  if (/^[A-Za-z]+$/.test(group)) {
    return { pieces: [...pieces, { kind: 'part', part: Prefix }], written };
  }
  if (!/^\d+$/.test(group)) {
    const parsed = parseNumberingPattern(group);
    return parsed && { pieces: [...pieces, ...parsed], written };
  }
  const known = getPatternParts([...base, ...pieces]);
  const hasYear = known.includes(Year) || known.includes(ShortYear);
  const parts = readDigits(group, { hasYear, written }, isLast);
  if (parts === null) return null;
  return {
    pieces: [...pieces, ...parts.map((part) => ({ kind: 'part' as const, part }))],
    written: parts.includes(Year) ? group.slice(0, 4) : written,
  };
};

/**
 * The pieces of a text typed or pasted into "Mẫu số" (Bảng 4.17a dòng 5) after `base`: tokens
 * (`{YYYY}`), or a number written out, e.g. "PC-2027-00001". `null` when it cannot be read.
 */
export const readTypedPattern = (
  text: string,
  base: readonly TNumberingPiece[] = [],
): TNumberingPiece[] | null => {
  const groups = text.match(/\{[A-Z]+\}|[A-Za-z]+|\d+|[^A-Za-z\d]/g) ?? [];
  const reading = groups.reduce<IReading | null>(
    (read, group, index) => read && readGroup(read, group, base, index === groups.length - 1),
    { pieces: [], written: null },
  );
  return reading?.pieces ?? null;
};

/** 5h: the part `added` holds twice by itself, else the one the pattern already has. */
export const findTypedRepeat = (
  base: readonly TNumberingPiece[],
  added: readonly TNumberingPiece[],
): ENumberingPart | undefined => findRepeatedPart([], added) ?? findRepeatedPart(base, added);

/**
 * The text whose parts no longer change as typing goes on: digits at the end may still grow into a
 * year or a sequence, so they are left out until they are a full year.
 */
export const getSettledText = (text: string): string => {
  const digits = /\d+$/.exec(text)?.[0] ?? '';
  return isNumberingFullYear(digits) ? text : text.slice(0, text.length - digits.length);
};

/** The characters of a text that no pattern can hold. */
const getForeign = (text: string): string[] =>
  NUMBERING_SEPARATORS.reduce<string>(
    (rest, separator) => rest.replaceAll(separator, ''),
    text.replace(/[A-Za-z\d{}]/g, ''),
  ).match(/./gsu) ?? [];

/**
 * Whether typing brought in a character no pattern can hold, such as "#". One that a paste left in
 * the box does not count, so the box may still be corrected.
 */
export const addsForeignCharacter = (before: string, after: string): boolean => {
  const kept = getForeign(before);
  return getForeign(after).some((char) => {
    const place = kept.indexOf(char);
    if (place >= 0) kept.splice(place, 1);
    return place < 0;
  });
};
