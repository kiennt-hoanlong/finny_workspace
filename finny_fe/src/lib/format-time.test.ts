import {
  formatVnDate,
  formatVnDateTime,
  formatVnDateTimeSeconds,
  formatVnMomentText,
  formatVnTime,
  getVnDaysSince,
} from './format-time';

/** Behind Vietnam by 7 hours, and by 12: a computer set to one reads another hour, or another day. */
const ZONES = ['UTC', 'America/New_York'];

afterEach(() => {
  vi.unstubAllEnvs();
});

describe.each(ZONES)('on a computer set to %s (TASK-1573)', (zone) => {
  beforeEach(() => {
    vi.stubEnv('TZ', zone);
  });

  it('writes the time, the day and the moment of Vietnam', () => {
    const moment = new Date('2027-01-04T17:05:09.000Z');
    expect(moment.getDate()).toBe(4);
    expect(formatVnTime(moment)).toBe('00:05');
    expect(formatVnDate(moment)).toBe('05/01/2027');
    expect(formatVnDateTime(moment)).toBe('05/01/2027 00:05');
    expect(formatVnDateTimeSeconds(moment)).toBe('05/01/2027 00:05:09');
    expect(formatVnMomentText('2027-01-04T17:05:09.000Z')).toBe('00:05 05/01/2027');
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

describe('formatVnTime and formatVnDateTimeSeconds', () => {
  it('write the time of day, then the moment to the second, in Vietnam time', () => {
    expect(formatVnTime(new Date('2027-01-12T02:02:00.000Z'))).toBe('09:02');
    expect(formatVnDateTimeSeconds(new Date('2027-01-12T02:05:41.000Z'))).toBe(
      '12/01/2027 09:05:41',
    );
  });
});

describe('getVnDaysSince', () => {
  it.each([
    ['1 once midnight in Vietnam has passed (E02)', '2027-01-04T16:50Z', '2027-01-04T17:10Z', 1],
    [
      '0 on the day itself, though UTC has moved on (E03)',
      '2027-01-04T17:30Z',
      '2027-01-05T16:00Z',
      0,
    ],
    [
      '5 for the same time of day five days later (E04)',
      '2027-01-05T02:00Z',
      '2027-01-10T02:00Z',
      5,
    ],
    ['2 across the end of a year', '2026-12-31T02:00Z', '2027-01-02T02:00Z', 2],
  ])('is %s', (_case, since, now, days) => {
    expect(getVnDaysSince(new Date(since), new Date(now))).toBe(days);
  });
});

describe('formatVnMomentText', () => {
  it('writes an ISO moment as time then day, in Vietnam time', () => {
    expect(formatVnMomentText('2027-01-12T03:05:00.000Z')).toBe('10:05 12/01/2027');
  });

  it('keeps any other text as it came', () => {
    expect(formatVnMomentText('12/01/2027')).toBe('12/01/2027');
  });
});
