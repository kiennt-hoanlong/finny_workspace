import {
  composeNumberingPattern,
  composeSuggestedNumbering,
  ENumberingIssue,
  ENumberingPart,
  ENumberResetCycle,
  findNumberingIssues,
  formatDocumentNumber,
  INumberingRuleDraft,
  parseNumberingPattern,
  readLatestNumber,
} from '@finny/shared';

const draft = (over: Partial<INumberingRuleDraft>): INumberingRuleDraft => ({
  prefix: 'PC',
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
  resetCycle: ENumberResetCycle.Yearly,
  startNumber: 1,
  ...over,
});

describe('parseNumberingPattern and composeNumberingPattern', () => {
  it('reads the parts and separators of a pattern', () => {
    expect(parseNumberingPattern('{PREFIX}{YY}{MM}/{SEQ}')).toEqual([
      { kind: 'part', part: ENumberingPart.Prefix },
      { kind: 'part', part: ENumberingPart.ShortYear },
      { kind: 'part', part: ENumberingPart.Month },
      { kind: 'separator', text: '/' },
      { kind: 'part', part: ENumberingPart.Sequence },
    ]);
  });

  it('refuses a character that is neither a part nor a separator', () => {
    expect(parseNumberingPattern('{PREFIX}A{SEQ}')).toBeNull();
    expect(parseNumberingPattern('{PREFIX}-{DAY}')).toBeNull();
  });

  it('writes the pieces back as the same pattern', () => {
    const pattern = '{PREFIX}-{YYYY}-{SEQ}';
    const pieces = parseNumberingPattern(pattern);
    expect(pieces === null ? null : composeNumberingPattern(pieces)).toBe(pattern);
  });
});

describe('formatDocumentNumber', () => {
  it('prints the parts and pads the sequence (Bảng 4.17b)', () => {
    const at = { year: 2027, month: 1 };
    expect(formatDocumentNumber(draft({}), at, 1)).toBe('PC-2027-00001');
    expect(
      formatDocumentNumber(draft({ pattern: '{PREFIX}{YY}{MM}/{SEQ}', seqLength: 4 }), at, 1),
    ).toBe('PC2701/0001');
    expect(formatDocumentNumber(draft({ pattern: '{PREFIX}-{SEQ}', seqLength: 6 }), at, 1)).toBe(
      'PC-000001',
    );
  });

  it('prints every digit past the length (7a)', () => {
    expect(formatDocumentNumber(draft({}), { year: 2027, month: 1 }, 100000)).toBe(
      'PC-2027-100000',
    );
  });
});

describe('findNumberingIssues', () => {
  it('lets a valid rule through', () => {
    expect(findNumberingIssues(draft({}))).toEqual([]);
  });

  it('5a: no sequence', () => {
    expect(findNumberingIssues(draft({ pattern: '{PREFIX}-{YYYY}' }))).toContainEqual({
      issue: ENumberingIssue.SequenceMissing,
    });
  });

  it('5b: yearly without a year', () => {
    expect(findNumberingIssues(draft({ pattern: '{PREFIX}-{SEQ}' }))).toEqual([
      { issue: ENumberingIssue.YearMissing },
    ]);
  });

  it('5b: a two digit year is enough', () => {
    expect(findNumberingIssues(draft({ pattern: '{PREFIX}{YY}-{SEQ}' }))).toEqual([]);
  });

  it('5c: monthly without a month, or without a year', () => {
    const monthly = ENumberResetCycle.Monthly;
    expect(findNumberingIssues(draft({ resetCycle: monthly }))).toEqual([
      { issue: ENumberingIssue.MonthMissing },
    ]);
    expect(
      findNumberingIssues(draft({ resetCycle: monthly, pattern: '{PREFIX}{MM}{SEQ}' })),
    ).toEqual([{ issue: ENumberingIssue.MonthMissing }]);
  });

  it('a rule that never restarts needs no year', () => {
    expect(
      findNumberingIssues(
        draft({ resetCycle: ENumberResetCycle.Never, pattern: '{PREFIX}-{SEQ}' }),
      ),
    ).toEqual([]);
  });

  it.each([2, 11])('5d: length %i', (seqLength) => {
    expect(findNumberingIssues(draft({ seqLength }))).toEqual([
      { issue: ENumberingIssue.LengthOutOfRange },
    ]);
  });

  it.each([3, 10])('5d: length %i is allowed', (seqLength) => {
    expect(findNumberingIssues(draft({ seqLength }))).toEqual([]);
  });

  it('5e: start below 1', () => {
    expect(findNumberingIssues(draft({ startNumber: 0 }))).toEqual([
      { issue: ENumberingIssue.StartBelowOne },
    ]);
  });

  it('5f: a prefix part with an empty prefix', () => {
    expect(findNumberingIssues(draft({ prefix: '  ' }))).toEqual([
      { issue: ENumberingIssue.PrefixMissing },
    ]);
  });

  it('5h: a part twice, naming it', () => {
    expect(findNumberingIssues(draft({ pattern: '{PREFIX}-{YYYY}{YYYY}-{SEQ}' }))).toEqual([
      { issue: ENumberingIssue.PartRepeated, part: ENumberingPart.Year },
    ]);
  });

  it('separators may repeat', () => {
    expect(findNumberingIssues(draft({ pattern: '{PREFIX}--{YYYY}--{SEQ}' }))).toEqual([]);
  });
});

describe('composeSuggestedNumbering', () => {
  it('fills the default pattern and length of the cycle (QT-43 d)', () => {
    expect(
      composeSuggestedNumbering({
        defaultPrefix: 'PC',
        defaultResetCycle: ENumberResetCycle.Yearly,
        suggestedPattern: null,
        suggestedSeqLength: null,
      }),
    ).toEqual({
      prefix: 'PC',
      pattern: '{PREFIX}-{YYYY}-{SEQ}',
      seqLength: 5,
      resetCycle: ENumberResetCycle.Yearly,
    });
  });

  it('keeps what the type sets', () => {
    expect(
      composeSuggestedNumbering({
        defaultPrefix: 'PT',
        defaultResetCycle: ENumberResetCycle.Monthly,
        suggestedPattern: '{PREFIX}{YY}{MM}/{SEQ}',
        suggestedSeqLength: 4,
      }).pattern,
    ).toBe('{PREFIX}{YY}{MM}/{SEQ}');
  });
});

describe('readLatestNumber (3a, 3b)', () => {
  it('a number without a year never restarts, and goes on from it', () => {
    expect(readLatestNumber('PT-000345', '2027-01-01')).toEqual({
      prefix: 'PT',
      pattern: '{PREFIX}-{SEQ}',
      seqLength: 6,
      resetCycle: ENumberResetCycle.Never,
      startNumber: 346,
    });
  });

  it('a number with a year and month restarts monthly; a new month starts at 1', () => {
    expect(readLatestNumber('PT2612/0345', '2027-01-01')).toEqual({
      prefix: 'PT',
      pattern: '{PREFIX}{YY}{MM}/{SEQ}',
      seqLength: 4,
      resetCycle: ENumberResetCycle.Monthly,
      startNumber: 1,
    });
  });

  it('a number with a year restarts yearly; the same year goes on', () => {
    expect(readLatestNumber('PT-2027-00009', '2027-01-01')).toMatchObject({
      pattern: '{PREFIX}-{YYYY}-{SEQ}',
      resetCycle: ENumberResetCycle.Yearly,
      startNumber: 10,
    });
    expect(readLatestNumber('PT-2026-00345', '2027-01-01')).toMatchObject({ startNumber: 1 });
  });

  it.each(['PC/A', '', 'PC-', '12345678901234567890'])('does not read %p', (text) => {
    expect(readLatestNumber(text, '2027-01-01')).toBeNull();
  });
});
