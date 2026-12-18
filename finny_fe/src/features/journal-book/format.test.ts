import { formatPeriodMonth } from './format';

describe('formatPeriodMonth', () => {
  it('names a period by the month of its first day', () => {
    expect(formatPeriodMonth('2027-10-01')).toBe('10/2027');
  });
});
