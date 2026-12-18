import { formatMonth, getFiguresDay } from './overview-period';

const january = {
  id: 'p',
  fiscalYear: 2027,
  startDate: '2027-01-01',
  endDate: '2027-01-31',
  isLocked: false,
};

describe('formatMonth', () => {
  it('names a period by its month and year', () => {
    expect(formatMonth('2027-01-01')).toBe('01/2027');
    expect(formatMonth('2026-12-31')).toBe('12/2026');
  });
});

describe('getFiguresDay', () => {
  it('is today while the period runs, its first and last day included', () => {
    expect(getFiguresDay(january, '2027-01-01')).toBe('2027-01-01');
    expect(getFiguresDay(january, '2027-01-28')).toBe('2027-01-28');
    expect(getFiguresDay(january, '2027-01-31')).toBe('2027-01-31');
  });

  it('is the last day of a period that is over', () => {
    expect(getFiguresDay(january, '2027-02-01')).toBe('2027-01-31');
  });

  it('is null for a period that has not started', () => {
    expect(getFiguresDay(january, '2026-12-31')).toBeNull();
  });
});
