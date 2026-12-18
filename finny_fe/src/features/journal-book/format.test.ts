import { formatBookAmount, formatDayRange, formatPeriodMonth } from './format';

describe('formatPeriodMonth', () => {
  it('names a period by the month of its first day', () => {
    expect(formatPeriodMonth('2027-10-01')).toBe('10/2027');
  });
});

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
