import { formatClockTime, formatVnDate, formatVnDateTime, getVnTodayIso } from './format-time';

describe('formatClockTime', () => {
  it.each(['vi', 'en'])('writes the local time as HH:mm on the 24-hour clock in %s', (locale) => {
    expect(formatClockTime(new Date(2026, 11, 9, 9, 5), locale)).toBe('09:05');
    expect(formatClockTime(new Date(2026, 11, 9, 21, 20), locale)).toBe('21:20');
    expect(formatClockTime(new Date(2026, 11, 9, 0, 0), locale)).toBe('00:00');
  });

  it('writes the time in the time zone it is given', () => {
    expect(formatClockTime(new Date('2027-01-05T02:00:00.000Z'), 'en', 'Asia/Ho_Chi_Minh')).toBe(
      '09:00',
    );
  });
});

describe('formatVnDate and formatVnDateTime', () => {
  it('write the day in Vietnam time, wherever the computer is set', () => {
    // 17:00 UTC on 15/01 is already 00:00 on 16/01 in Vietnam.
    expect(formatVnDate(new Date('2027-01-15T16:59:00.000Z'))).toBe('15/01/2027');
    expect(formatVnDate(new Date('2027-01-15T17:00:00.000Z'))).toBe('16/01/2027');
    expect(formatVnDateTime(new Date('2027-01-05T02:00:00.000Z'))).toBe('05/01/2027 09:00');
  });
});

describe('getVnTodayIso', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('gives the day in Vietnam time as ISO, wherever the computer is set', () => {
    // On a computer set to Vietnam time its own day is the day of the books, so the test sets it to
    // UTC, where 17:00 UTC is still 4 February.
    vi.stubEnv('TZ', 'UTC');
    expect(getVnTodayIso(new Date('2027-02-04T16:59:00.000Z'))).toBe('2027-02-04');
    expect(getVnTodayIso(new Date('2027-02-04T17:00:00.000Z'))).toBe('2027-02-05');
  });
});
