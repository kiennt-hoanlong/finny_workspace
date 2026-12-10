import { formatClockTime } from './format-time';

describe('formatClockTime', () => {
  it.each(['vi', 'en'])('writes the local time as HH:mm on the 24-hour clock in %s', (locale) => {
    expect(formatClockTime(new Date(2026, 11, 9, 9, 5), locale)).toBe('09:05');
    expect(formatClockTime(new Date(2026, 11, 9, 21, 20), locale)).toBe('21:20');
    expect(formatClockTime(new Date(2026, 11, 9, 0, 0), locale)).toBe('00:00');
  });
});
