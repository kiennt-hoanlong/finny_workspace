import { formatVnNumber, parseVnNumber, sanitizeNumberText } from './number-format';

describe('Vietnamese number format', () => {
  it('groups thousands with dots and uses a comma for decimals', () => {
    expect([formatVnNumber(1250000, 0), formatVnNumber(1250.5, 2)]).toEqual([
      '1.250.000',
      '1.250,50',
    ]);
  });

  it('shows only the decimals a number has once fewer may show', () => {
    expect([formatVnNumber(1250000, 2, 0), formatVnNumber(1250.5, 2, 0)]).toEqual([
      '1.250.000',
      '1.250,5',
    ]);
  });

  it('reads back what it prints, and nothing for an empty field', () => {
    expect([
      parseVnNumber('1.250.000', { fractionDigits: 0, allowNegative: false }),
      parseVnNumber('1.250,5', { fractionDigits: 2, allowNegative: false }),
      parseVnNumber('', { fractionDigits: 0, allowNegative: false }),
      parseVnNumber('-', { fractionDigits: 0, allowNegative: true }),
    ]).toEqual([1250000, 1250.5, null, null]);
  });

  it.each([
    ['(5.000.000)', '-5.000.000', -5_000_000],
    ['\u22125.000.000', '-5.000.000', -5_000_000],
    [' ( 1.250,5 )', '-1.250,5', -1250.5],
    ['(', '-', null],
  ])('reads the negative amount "%s" of a spreadsheet when allowed', (text, kept, value) => {
    const options = { fractionDigits: 2, allowNegative: true };
    expect(sanitizeNumberText(text, options)).toBe(kept);
    expect(parseVnNumber(text, options)).toBe(value);
    expect(sanitizeNumberText(text, { ...options, allowNegative: false })).toBe(kept.slice(1));
  });

  it('drops characters that cannot be part of the number', () => {
    expect([
      sanitizeNumberText('12a3', { fractionDigits: 0, allowNegative: false }),
      sanitizeNumberText('-5', { fractionDigits: 0, allowNegative: false }),
      sanitizeNumberText('-5', { fractionDigits: 0, allowNegative: true }),
      sanitizeNumberText('1,5', { fractionDigits: 0, allowNegative: false }),
      sanitizeNumberText('1,234,5', { fractionDigits: 2, allowNegative: false }),
      sanitizeNumberText('3-4', { fractionDigits: 0, allowNegative: true }),
    ]).toEqual(['123', '5', '-5', '15', '1,23', '34']);
  });
});
