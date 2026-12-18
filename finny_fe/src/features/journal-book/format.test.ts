import { formatBookAmount, formatDayRange, toFileSize } from './format';

describe('formatDayRange', () => {
  it('writes both days as the books do', () => {
    expect(formatDayRange('2027-01-01', '2027-01-31')).toBe('01/01/2027 – 31/01/2027');
  });
});

describe('formatBookAmount', () => {
  it('groups the thousands, and leaves the side without an amount empty', () => {
    expect([formatBookAmount(30_000_000), formatBookAmount(0)]).toEqual(['30.000.000', '']);
  });
});

describe('toFileSize', () => {
  it('reads megabytes with one decimal, and kilobytes whole, never none', () => {
    expect(toFileSize(1_258_291)).toEqual({ size: '1,2', unit: 'mb' });
    expect(toFileSize(482_133)).toEqual({ size: '471', unit: 'kb' });
    expect(toFileSize(12)).toEqual({ size: '1', unit: 'kb' });
  });
});
