import {
  addDays,
  addMonths,
  calendarDateOf,
  daysBetween,
  endOfFiscalYearPlus,
  firstOfMonth,
  formatDay,
  lastOfMonth,
} from './calendar';

describe('calendar dates', () => {
  it('reads the day in Viet Nam, not in UTC', () => {
    // 23:30 UTC on 20/01 is already 06:30 on 21/01 in Viet Nam.
    expect(calendarDateOf(new Date('2027-01-20T23:30:00Z'))).toBe('2027-01-21');
    expect(calendarDateOf(new Date('2027-01-20T16:59:59Z'))).toBe('2027-01-20');
  });

  it('writes a day as a person reads it', () => {
    expect(formatDay('2027-01-04')).toBe('04/01/2027');
  });

  it('adds days across a month and a year', () => {
    expect(addDays('2027-01-31', 1)).toBe('2027-02-01');
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('counts calendar days between two dates, signed', () => {
    expect(daysBetween('2027-01-20', '2027-04-20')).toBe(90);
    expect(daysBetween('2027-04-20', '2027-01-20')).toBe(-90);
  });

  it('gives the first day of a date’s month', () => {
    expect(firstOfMonth('2027-02-15')).toBe('2027-02-01');
  });

  it('gives the last day of a date’s month, leap years included', () => {
    expect(lastOfMonth('2027-02-15')).toBe('2027-02-28');
    expect(lastOfMonth('2028-02-01')).toBe('2028-02-29');
    expect(lastOfMonth('2027-12-31')).toBe('2027-12-31');
  });

  it('adds months, staying in the month it lands in', () => {
    expect(addMonths('2027-01-01', 12)).toBe('2028-01-01');
    expect(addMonths('2027-11-15', 15)).toBe('2029-02-15');
    expect(addMonths('2027-10-31', 4)).toBe('2028-02-29');
    expect(addMonths('2027-03-01', -3)).toBe('2026-12-01');
  });

  it('gives the first day after the calendar year of a date, plus some years (QT-49 example)', () => {
    expect(endOfFiscalYearPlus('2027-03-15', 10)).toBe('2038-01-01');
  });
});
