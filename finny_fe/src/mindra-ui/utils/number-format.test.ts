import {
  formatVnDecimal,
  formatVnNumber,
  parsePastedDecimal,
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

  it('takes a dot for one that parts groups while a number is edited', () => {
    // "30.000" with its last digit deleted, "1.234" with one more: neither has decimals.
    const options = { fractionDigits: 2, allowNegative: false };
    expect([parseVnDecimal('30.00', options), parseVnDecimal('1.2345', options)]).toEqual([
      '3000',
      '12345',
    ]);
  });
});

describe('a number copied from elsewhere', () => {
  const parse = (text: string, fractionDigits: number, allowNegative = false) =>
    parsePastedDecimal(text, { fractionDigits, allowNegative });

  it.each([
    ['30.000.000,00', '30000000'],
    ['30000000.00', '30000000'],
    ['30000000,00', '30000000'],
    ['30,000,000.00', '30000000'],
    ['30 000 000,00', '30000000'],
    // Neither way to write a number, but two digits are no group: they can only be decimals.
    ['30.000.000.00', '30000000'],
    ['30,000,000,00', '30000000'],
    ['30.000.000', '30000000'],
    ['30,000,000', '30000000'],
    ['30 000 000', '30000000'],
    ['30000000', '30000000'],
    ['30.000', '30000'],
    ['30,000', '30000'],
    ['0', '0'],
  ])('in whole dong, %s is %s', (text, decimal) => {
    expect(parse(text, 0)).toBe(decimal);
  });

  it.each([
    ['33.333.333,67', '33333334'],
    ['33,333,333.50', '33333334'],
    ['33.333.333,49', '33333333'],
    ['0,4', '0'],
    ['999.999.999.999.999,50', '1000000000000000'],
  ])('in whole dong, %s is rounded half up to %s', (text, decimal) => {
    expect(parse(text, 0)).toBe(decimal);
  });

  it.each([
    ['1234.56', '1234.56'],
    ['1,234.56', '1234.56'],
    ['1.234,56', '1234.56'],
    ['1234,56', '1234.56'],
    ['1 234,56', '1234.56'],
    ['1,234,567.8', '1234567.8'],
    ['1.234.567,8', '1234567.8'],
    ['1234.5', '1234.5'],
    ['1,234,567', '1234567'],
    ['.5', '0.5'],
    [',5', '0.5'],
    ['999,999,999,999,999.99', '999999999999999.99'],
    // Three digits after the mark are decimals once it cannot part groups, and are rounded to two.
    ['1234.567', '1234.57'],
    ['0.125', '0.13'],
    ['1.234,567', '1234.57'],
    ['1,234.567', '1234.57'],
    ['9.999,999', '10000'],
    // Alone after one to three digits it does part them: a field of two decimals holds no third.
    ['1.234', '1234'],
    ['1,234', '1234'],
  ])('with two decimals, %s is %s', (text, decimal) => {
    expect(parse(text, 2)).toBe(decimal);
  });

  it.each([
    ['25.480,125', '25480.125'],
    ['25,480.125', '25480.125'],
    ['25.480', '25480'],
    // Written as the field writes it, with a third decimal the field has.
    ['25,480', '25.48'],
  ])('with six decimals, %s is %s', (text, decimal) => {
    expect(parse(text, 6)).toBe(decimal);
  });

  it.each([
    ['-1,234.56', '-1234.56', '1234.56'],
    ['\u22121.234,56', '-1234.56', '1234.56'],
    ['(1,234.56)', '-1234.56', '1234.56'],
    [' ( 1.234,56 ) ', '-1234.56', '1234.56'],
  ])('where a negative amount is allowed, %s is %s', (text, negative, positive) => {
    expect([parse(text, 2, true), parse(text, 2)]).toEqual([negative, positive]);
  });

  it.each([
    ['30.000.000,00 đ', '30000000'],
    ['VND 30,000,000.00', '30000000'],
    ['$30,000,000.00', '30000000'],
    // One cell of a workbook ends its line.
    [' 30,000,000.00 \r\n', '30000000'],
    ['Tổng cộng: 30.000.000.', '30000000'],
    // The spaces a page and a French workbook part groups with, which do not break a line.
    ['30\u00a0000\u00a0000,00', '30000000'],
    ['30\u202f000\u202f000,00', '30000000'],
  ])('amid what is copied with it, "%s" is %s', (text, decimal) => {
    expect(parse(text, 0)).toBe(decimal);
  });

  it.each(['', 'abc', '-', '12a3', '01/02/2027', '3E+07', '1,234.56\t7,890.12', '1,00\n2,00'])(
    'is not there without one number, and one only: "%s"',
    (text) => {
      expect(parse(text, 2)).toBeNull();
    },
  );
});
