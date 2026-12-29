import {
  formatVnDecimal,
  formatVnNumber,
  parseVnDecimal,
  sanitizeNumberText,
  trimDecimal,
} from './number-format';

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

  it('writes a total past what a number holds to its last digit', () => {
    expect(formatVnNumber(10_999_999_999_999_989n, 0)).toBe('10.999.999.999.999.989');
  });

  it.each([
    ['1000', 0, '1.000'],
    ['1000.5', 2, '1.000,50'],
    ['-1250.5', 2, '-1.250,50'],
    ['-100', 0, '-100'],
    ['25400.500000', 0, '25.400,5'],
    ['999999999999999.99', 2, '999.999.999.999.999,99'],
  ])('writes the decimal string %s with %i decimals at least as %s', (decimal, fewest, text) => {
    expect(formatVnDecimal(decimal, fewest)).toBe(text);
  });

  it('reads back what it prints, and nothing for an empty field', () => {
    expect([
      parseVnDecimal('1.250.000', { fractionDigits: 0, allowNegative: false }),
      parseVnDecimal('1.250,5', { fractionDigits: 2, allowNegative: false }),
      parseVnDecimal('999.999.999.999.999,99', { fractionDigits: 2, allowNegative: false }),
      parseVnDecimal('', { fractionDigits: 0, allowNegative: false }),
      parseVnDecimal('-', { fractionDigits: 0, allowNegative: true }),
    ]).toEqual(['1250000', '1250.5', '999999999999999.99', null, null]);
  });

  it.each([
    ['0100.50', '100.5'],
    ['1000.00', '1000'],
    ['0.00', '0'],
    ['.5', '0.5'],
    ['1250.', '1250'],
    ['-0.50', '-0.5'],
  ])('writes the decimal string %s the short way, %s', (decimal, trimmed) => {
    expect(trimDecimal(decimal)).toBe(trimmed);
  });

  it.each([
    ['(5.000.000)', '-5.000.000', '-5000000'],
    ['\u22125.000.000', '-5.000.000', '-5000000'],
    [' ( 1.250,5 )', '-1.250,5', '-1250.5'],
    ['(', '-', null],
  ])('reads the negative amount "%s" of a spreadsheet when allowed', (text, kept, value) => {
    const options = { fractionDigits: 2, allowNegative: true };
    expect(sanitizeNumberText(text, options)).toBe(kept);
    expect(parseVnDecimal(text, options)).toBe(value);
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
