import { EEntrySide } from '@finny/shared';

import {
  formatBalance,
  formatForeignAmount,
  formatMonth,
  formatMonthRange,
  formatRate,
} from './format';

const LABELS = { [EEntrySide.Debit]: 'Nợ', [EEntrySide.Credit]: 'Có' };

describe('formatMonth', () => {
  it('names a period by its month and year', () => {
    expect(formatMonth('2027-01-01')).toBe('01/2027');
    expect(formatMonth('2026-12-31')).toBe('12/2026');
  });
});

describe('formatMonthRange', () => {
  it('names one month once and two months as a range', () => {
    expect(formatMonthRange('2027-01-01', '2027-01-31')).toBe('01/2027');
    expect(formatMonthRange('2026-12-01', '2027-01-01')).toBe('12/2026 – 01/2027');
  });
});

describe('formatBalance', () => {
  it('writes the amount, then its side', () => {
    expect(formatBalance({ amount: 153_000_000, side: EEntrySide.Credit }, LABELS)).toBe(
      '153.000.000 Có',
    );
    expect(formatBalance({ amount: 35_400_000, side: EEntrySide.Debit }, LABELS)).toBe(
      '35.400.000 Nợ',
    );
  });

  it('leaves the side out of a balance of 0', () => {
    expect(formatBalance({ amount: 0, side: EEntrySide.Debit }, LABELS)).toBe('0');
  });
});

describe('formatForeignAmount', () => {
  it.each([
    ['1000', '1.000,00'],
    ['1000.5', '1.000,50'],
    ['0.01', '0,01'],
    ['1234567890123.45', '1.234.567.890.123,45'],
  ])('writes %s as %s', (amount, text) => {
    expect(formatForeignAmount(amount)).toBe(text);
  });
});

describe('formatRate', () => {
  it.each([
    ['25400.000000', '25.400'],
    ['25400.500000', '25.400,5'],
    ['0.000001', '0,000001'],
    ['999999999999900.123456', '999.999.999.999.900,123456'],
  ])('writes %s as %s, with the decimals it needs', (rate, text) => {
    expect(formatRate(rate)).toBe(text);
  });
});
