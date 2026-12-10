import { formatClockTime, formatVnDate } from './format-time';

describe('formatClockTime', () => {
  it.each(['vi', 'en'])('writes the local time as HH:mm on the 24-hour clock in %s', (locale) => {
    expect(formatClockTime(new Date(2026, 11, 9, 9, 5), locale)).toBe('09:05');
    expect(formatClockTime(new Date(2026, 11, 9, 21, 20), locale)).toBe('21:20');
    expect(formatClockTime(new Date(2026, 11, 9, 0, 0), locale)).toBe('00:00');
  });
});

describe('formatVnDate', () => {
  it('writes the day as dd/MM/yyyy', () => {
    expect(formatVnDate(new Date('2027-01-05T02:10:00.000Z'))).toBe('05/01/2027');
  });

  it('writes the day in Vietnam time, wherever the computer is set', () => {
    // 17:00 UTC on 15/01 is already 00:00 on 16/01 in Vietnam.
    expect(formatVnDate(new Date('2027-01-15T16:59:00.000Z'))).toBe('15/01/2027');
    expect(formatVnDate(new Date('2027-01-15T17:00:00.000Z'))).toBe('16/01/2027');
  });
});
