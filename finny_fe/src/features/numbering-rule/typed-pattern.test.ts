import { composeNumberingPattern, ENumberingPart, parseNumberingPattern } from '@finny/shared';
import { describe, expect, it } from 'vitest';

import {
  addsForeignCharacter,
  findTypedRepeat,
  getSettledText,
  readTypedPattern,
} from './typed-pattern';

const read = (text: string, base = ''): string | null => {
  const pieces = readTypedPattern(text, parseNumberingPattern(base) ?? []);
  return pieces && composeNumberingPattern(pieces);
};

describe('typed-pattern', () => {
  it.each([
    ['{PREFIX}-{YYYY}-{SEQ}', '{PREFIX}-{YYYY}-{SEQ}'],
    ['PC-2027-00001', '{PREFIX}-{YYYY}-{SEQ}'],
    ['PC2701/0001', '{PREFIX}{YY}{MM}/{SEQ}'],
    ['PC-202701-0001', '{PREFIX}-{YYYY}{MM}-{SEQ}'],
    ['PC-2027-01-0001', '{PREFIX}-{YYYY}-{MM}-{SEQ}'],
    ['PT-000346', '{PREFIX}-{SEQ}'],
    ['PC-2027-1999', '{PREFIX}-{YYYY}-{SEQ}'],
    ['PC-2027-2027', '{PREFIX}-{YYYY}-{YYYY}'],
    ['PC-2027-2027-00001', '{PREFIX}-{YYYY}-{YYYY}-{SEQ}'],
  ])('reads %s', (text, pattern) => {
    expect(read(text)).toBe(pattern);
  });

  it('reads two digits as the month once the pattern has a year', () => {
    expect(read('03', '{YYYY}')).toBe('{MM}');
    expect(read('27')).toBe('{YY}');
  });

  it.each(['PC#1', '{YYYY', '{ABC}', 'PC-123-0001', 'PC-1'])('does not read %s', (text) => {
    expect(read(text)).toBeNull();
  });

  it('BA-Q-079 names the part repeated in the text before one the pattern has', () => {
    const base = parseNumberingPattern('{PREFIX}-{SEQ}') ?? [];
    const added = readTypedPattern('PC-2027-2027') ?? [];
    expect(findTypedRepeat(base, added)).toBe(ENumberingPart.Year);
    expect(findTypedRepeat(base, readTypedPattern('PC') ?? [])).toBe(ENumberingPart.Prefix);
    expect(findTypedRepeat(base, readTypedPattern('2027') ?? [])).toBeUndefined();
  });

  it('waits for the digits at the end, but for a full year', () => {
    expect(getSettledText('PC-202')).toBe('PC-');
    expect(getSettledText('PC-2027')).toBe('PC-2027');
    expect(getSettledText('PC-00001')).toBe('PC-');
  });

  it.each([
    ['PC', 'PC#', true],
    ['PC', 'PCĐ', true],
    ['', '(', true],
    ['PC-##', 'PC-##@', true],
    ['PC-#', 'PC-@', true],
    ['PC-##', 'PC-#', false],
    ['PC-##', 'PC-##1', false],
    ['', 'pC1{}-/._ ', false],
  ])('US-21 R06 from "%s" to "%s" adds a character no pattern holds: %s', (before, after, adds) => {
    expect(addsForeignCharacter(before, after)).toBe(adds);
  });
});
