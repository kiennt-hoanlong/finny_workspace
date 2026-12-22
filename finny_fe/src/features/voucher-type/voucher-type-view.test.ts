import { ENumberingPart, ERetentionPeriod } from '@finny/shared';

import {
  composeSampleNumber,
  describeNumberingPattern,
  getRetentionsFrom,
  getRowAfterRemoval,
  getSampleYear,
  joinNames,
  readMissingRegulation,
} from './voucher-type-view';

const WORDS = {
  parts: {
    [ENumberingPart.Prefix]: 'tiền tố',
    [ENumberingPart.Year]: 'năm 4 chữ số',
    [ENumberingPart.ShortYear]: 'năm 2 chữ số',
    [ENumberingPart.Month]: 'tháng',
    [ENumberingPart.Sequence]: 'số thứ tự',
  },
  separators: { '-': 'gạch ngang', '/': 'gạch chéo' },
};

describe('describeNumberingPattern (Figma 753:28606)', () => {
  it('reads the default pattern out in words, the first letter upper case', () => {
    expect(describeNumberingPattern('{PREFIX}-{YYYY}-{SEQ}', WORDS)).toBe(
      'Tiền tố, gạch ngang, năm 4 chữ số, gạch ngang, số thứ tự',
    );
  });

  it('shows a pattern that does not read as it is stored', () => {
    expect(describeNumberingPattern('PC{X}', WORDS)).toBe('PC{X}');
  });
});

describe('composeSampleNumber (Bảng 4.10a, ví dụ PC-2027-00001)', () => {
  it('prints the first number of the year, the empty pattern and length as the defaults', () => {
    expect(
      composeSampleNumber(
        { defaultPrefix: 'PC', suggestedPattern: '', suggestedSeqLength: '' },
        2027,
      ),
    ).toBe('PC-2027-00001');
  });

  it('follows the pattern and the length typed (E02)', () => {
    expect(
      composeSampleNumber(
        {
          defaultPrefix: 'PT',
          suggestedPattern: '{PREFIX}{YY}{MM}/{SEQ}',
          suggestedSeqLength: '10',
        },
        2027,
      ),
    ).toBe('PT2701/0000000001');
  });

  it('prints nothing while the length is out of 3 to 10', () => {
    expect(
      composeSampleNumber(
        { defaultPrefix: 'PC', suggestedPattern: '', suggestedSeqLength: '11' },
        2027,
      ),
    ).toBeNull();
  });
});

describe('getRowAfterRemoval (QT-93 b)', () => {
  it('selects the row above, the one below for the first row, none for the only one', () => {
    expect(getRowAfterRemoval(['a', 'b', 'c'], 'b')).toBe('a');
    expect(getRowAfterRemoval(['a', 'b'], 'a')).toBe('b');
    expect(getRowAfterRemoval(['a'], 'a')).toBeNull();
  });
});

describe('joinNames', () => {
  it('joins with commas and the last name with "và"', () => {
    expect(joinNames(['Hoàn Long', 'Mindra', 'Công ty X'], ', ', ' và ')).toBe(
      'Hoàn Long, Mindra và Công ty X',
    );
    expect(joinNames(['Hoàn Long'], ', ', ' và ')).toBe('Hoàn Long');
  });
});

describe('readMissingRegulation (3b)', () => {
  it('reads the count of the other companies, then the names', () => {
    expect(readMissingRegulation(['1', 'Hoàn Long'])).toEqual({
      otherCount: 1,
      companyNames: ['Hoàn Long'],
    });
  });
});

describe('getRetentionsFrom (3h)', () => {
  it('lists the retentions from the one the type has up', () => {
    expect(getRetentionsFrom(ERetentionPeriod.TenYears)).toEqual([
      ERetentionPeriod.TenYears,
      ERetentionPeriod.Permanent,
    ]);
  });
});

describe('getSampleYear', () => {
  it('shows the first year Finny gives numbers in until that year comes (QT-73 h)', () => {
    expect(getSampleYear('2026-12-21')).toBe(2027);
  });

  it('shows the current year after that', () => {
    expect(getSampleYear('2028-03-01')).toBe(2028);
  });
});
