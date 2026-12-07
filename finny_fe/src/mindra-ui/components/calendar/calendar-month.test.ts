import {
  addMonths,
  clampIsoDate,
  getMonthWeeks,
  getNextFocusDate,
  getTodayIso,
} from './calendar-month';

describe('getMonthWeeks', () => {
  it('starts weeks on Monday and fills them with the days around the month', () => {
    const weeks = getMonthWeeks(2026, 12);
    expect([weeks.length, weeks[0], weeks.at(-1)?.at(-1)]).toEqual([
      5,
      [
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
        '2026-12-06',
      ],
      '2027-01-03',
    ]);
  });

  it('needs six weeks when the 1st falls late in the week (08/2026 starts on Saturday)', () => {
    const weeks = getMonthWeeks(2026, 8);
    expect([weeks.length, weeks[0]?.[5], weeks.at(-1)?.at(-1)]).toEqual([
      6,
      '2026-08-01',
      '2026-09-06',
    ]);
  });

  it('knows February of leap and common years', () => {
    const lastDay = (year: number) =>
      getMonthWeeks(year, 2)
        .flat()
        .filter((day) => day.startsWith(`${year}-02`))
        .at(-1);
    expect([lastDay(2026), lastDay(2028)]).toEqual(['2026-02-28', '2028-02-29']);
  });
});

describe('addMonths', () => {
  it('keeps the day, or takes the last day of a shorter month', () => {
    expect([
      addMonths('2027-01-31', 1),
      addMonths('2026-12-15', 1),
      addMonths('2028-02-29', -12),
    ]).toEqual(['2027-02-28', '2027-01-15', '2027-02-28']);
  });
});

describe('getNextFocusDate', () => {
  it.each([
    ['ArrowRight', false, '2026-12-16'],
    ['ArrowLeft', false, '2026-12-14'],
    ['ArrowDown', false, '2026-12-22'],
    ['ArrowUp', false, '2026-12-08'],
    ['Home', false, '2026-12-14'],
    ['End', false, '2026-12-20'],
    ['PageDown', false, '2027-01-15'],
    ['PageUp', false, '2026-11-15'],
    ['PageDown', true, '2027-12-15'],
    ['PageUp', true, '2025-12-15'],
  ])('moves %s (Shift %s) from Tuesday 15/12/2026 to %s', (key, shiftKey, expected) => {
    expect(getNextFocusDate('2026-12-15', key, shiftKey)).toBe(expected);
  });

  it('crosses into the next year', () => {
    expect(getNextFocusDate('2026-12-31', 'ArrowRight', false)).toBe('2027-01-01');
  });

  it('ignores other keys', () => {
    expect(getNextFocusDate('2026-12-15', 'a', false)).toBeUndefined();
  });
});

describe('clampIsoDate', () => {
  it('keeps a day inside the allowed range', () => {
    expect([
      clampIsoDate('2026-12-04', '2026-12-05', '2026-12-25'),
      clampIsoDate('2026-12-26', '2026-12-05', '2026-12-25'),
      clampIsoDate('2026-12-10', undefined, undefined),
    ]).toEqual(['2026-12-05', '2026-12-25', '2026-12-10']);
  });
});

describe('getTodayIso', () => {
  it('gives the local calendar day', () => {
    expect(getTodayIso(new Date(2026, 11, 7, 23, 30))).toBe('2026-12-07');
  });
});
