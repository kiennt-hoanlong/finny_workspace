import { EEntrySide } from '@finny/shared';

import { formatBalance, formatMonth } from './format';

const LABELS = { [EEntrySide.Debit]: 'Nợ', [EEntrySide.Credit]: 'Có' };

describe('formatMonth', () => {
  it('names a period by its month and year', () => {
    expect(formatMonth('2027-01-01')).toBe('01/2027');
    expect(formatMonth('2026-12-31')).toBe('12/2026');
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
