import {
  lastDueTime,
  lastDueTimeOf,
  parseWeeklyCron,
  vietnamDay,
  vietnamDayString,
} from './daily-time';

const at1am = { hour: 1, minute: 0 };

describe('lastDueTime', () => {
  it('is today at the time in Vietnam once that time has come', () => {
    // 02:30 in Vietnam on 11/12 is 19:30 UTC on 10/12.
    expect(lastDueTime(new Date('2026-12-10T19:30:00Z'), at1am)).toEqual(
      new Date('2026-12-10T18:00:00Z'),
    );
  });

  it('is the day before until the time comes', () => {
    // 00:59 in Vietnam on 11/12.
    expect(lastDueTime(new Date('2026-12-10T17:59:00Z'), at1am)).toEqual(
      new Date('2026-12-09T18:00:00Z'),
    );
  });

  it('is the moment itself at the time', () => {
    expect(lastDueTime(new Date('2026-12-10T18:00:00Z'), at1am)).toEqual(
      new Date('2026-12-10T18:00:00Z'),
    );
  });

  it('counts the day in Vietnam, not in UTC', () => {
    // 08:00 in Vietnam on 1/1 is 01:00 UTC on 1/1; at 07:30 there it is still due on 31/12.
    expect(lastDueTime(new Date('2027-01-01T00:30:00Z'), { hour: 8, minute: 0 })).toEqual(
      new Date('2026-12-31T01:00:00Z'),
    );
  });
});

describe('lastDueTimeOf', () => {
  it('is the start of the current step for a job due every few minutes', () => {
    // 10:07:30 in Vietnam is 03:07:30 UTC.
    expect(lastDueTimeOf(new Date('2026-12-11T03:07:30Z'), { everyMinutes: 5 })).toEqual(
      new Date('2026-12-11T03:05:00Z'),
    );
    expect(lastDueTimeOf(new Date('2026-12-11T03:10:00Z'), { everyMinutes: 5 })).toEqual(
      new Date('2026-12-11T03:10:00Z'),
    );
  });

  it('is the time of day for a daily job', () => {
    expect(lastDueTimeOf(new Date('2026-12-10T19:30:00Z'), at1am)).toEqual(
      new Date('2026-12-10T18:00:00Z'),
    );
  });
});

describe('vietnamDay', () => {
  it('changes at midnight in Vietnam, not in UTC', () => {
    const lateEvening = new Date('2027-01-05T23:59:00.000+07:00');
    const midnight = new Date('2027-01-06T00:00:00.000+07:00');

    expect(vietnamDay(midnight) - vietnamDay(lateEvening)).toBe(1);
    expect(vietnamDay(new Date('2027-01-06T16:59:00.000Z'))).toBe(vietnamDay(midnight));
  });
});

describe('vietnamDayString', () => {
  it('writes the day in Vietnam, past midnight UTC+7 included', () => {
    expect(vietnamDayString(new Date('2027-01-04T16:59:00Z'))).toBe('2027-01-04');
    expect(vietnamDayString(new Date('2027-01-04T17:00:00Z'))).toBe('2027-01-05');
  });
});

describe('lastDueTimeOf, weekly (FIN-02 QT-86 c: 08:15 every Monday)', () => {
  const monday0815 = { weekday: 1, hour: 8, minute: 15 };

  it('H31: on Monday 01/03/2027 at 08:15 in Vietnam it is due that moment', () => {
    // 08:15 in Vietnam is 01:15 UTC.
    expect(lastDueTimeOf(new Date('2027-03-01T01:15:00Z'), monday0815)).toEqual(
      new Date('2027-03-01T01:15:00Z'),
    );
  });

  it('E14: a run missed at 08:15 is still the one due at 10:00, and all week long', () => {
    expect(lastDueTimeOf(new Date('2027-03-01T03:00:00Z'), monday0815)).toEqual(
      new Date('2027-03-01T01:15:00Z'),
    );
    expect(lastDueTimeOf(new Date('2027-03-07T16:59:00Z'), monday0815)).toEqual(
      new Date('2027-03-01T01:15:00Z'),
    );
  });

  it('before 08:15 on Monday it is the Monday before', () => {
    expect(lastDueTimeOf(new Date('2027-03-01T01:14:00Z'), monday0815)).toEqual(
      new Date('2027-02-22T01:15:00Z'),
    );
  });
});

describe('parseWeeklyCron', () => {
  it('reads "minute hour * * weekday"', () => {
    expect(parseWeeklyCron('15 8 * * 1')).toEqual({ weekday: 1, hour: 8, minute: 15 });
  });

  it('refuses anything else', () => {
    expect(parseWeeklyCron('15 8 * * *')).toBeNull();
    expect(parseWeeklyCron('61 8 * * 1')).toBeNull();
    expect(parseWeeklyCron('15 8 * * 7')).toBeNull();
  });
});
