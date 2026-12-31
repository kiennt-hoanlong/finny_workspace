import {
  formatDayText,
  formatIsoAsVnDate,
  getVnTodayIso,
  maskVnDateText,
  parseVnDate,
  readIsoDate,
} from './date-format';

describe('Vietnamese date format', () => {
  it('adds the slashes while typing dd/mm/yyyy', () => {
    expect(
      ['0', '041', '04122', '04122026', '04/12/2026', '0412202699'].map(maskVnDateText),
    ).toEqual(['0', '04/1', '04/12/2', '04/12/2026', '04/12/2026', '04/12/2026']);
  });

  it('turns a real date into ISO and rejects impossible ones', () => {
    expect(
      ['04/12/2026', '29/02/2028', '31/02/2026', '29/02/2026', '04/12'].map(parseVnDate),
    ).toEqual(['2026-12-04', '2028-02-29', null, null, null]);
  });

  it('prints an ISO date as dd/mm/yyyy', () => {
    expect(formatIsoAsVnDate('2026-12-04')).toBe('04/12/2026');
  });

  it('reads a real day and nothing else (FIN-02 US-02 R51, FIN-02 US-07 H26)', () => {
    expect(
      ['2027-01-01', '2027-01-31', '2027-12-31', '2028-02-29'].map((day) => readIsoDate(day)),
    ).toEqual(['2027-01-01', '2027-01-31', '2027-12-31', '2028-02-29']);
    expect(
      [null, undefined, '', '31/0', '31/06/2027', '2027-06-31', '2027-02-29', '0000-01-01'].map(
        (day) => readIsoDate(day),
      ),
    ).toEqual(Array.from({ length: 8 }, () => null));
  });

  it.each([
    '00/01/2027',
    '32/01/2027',
    '31/04/2027',
    '15/00/2027',
    '15/13/2027',
    '29/02/2027',
    '01/01/0000',
  ])('takes %s for no real day (FIN-02 US-07 R54, FIN-02 US-02 R51)', (text) => {
    expect(parseVnDate(text)).toBeNull();
  });

  it('prints a day box: a real day as dd/mm/yyyy, any other text as typed', () => {
    expect([null, '2027-06-30', '31/06/2027', '31/0'].map(formatDayText)).toEqual([
      '',
      '30/06/2027',
      '31/06/2027',
      '31/0',
    ]);
  });
});

describe('getVnTodayIso', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(['UTC', 'America/New_York'])(
    'gives the day of Vietnam on a computer set to %s',
    (zone) => {
      vi.stubEnv('TZ', zone);
      // 17:00 UTC is midnight in Vietnam: the next day there, still the same one on that computer.
      expect(getVnTodayIso(new Date('2027-02-04T16:59:00.000Z'))).toBe('2027-02-04');
      const midnight = new Date('2027-02-04T17:00:00.000Z');
      expect(midnight.getDate()).toBe(4);
      expect(getVnTodayIso(midnight)).toBe('2027-02-05');
    },
  );
});
