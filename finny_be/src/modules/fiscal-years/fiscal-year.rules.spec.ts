import { EApiErrorCode } from '@finny/shared';
import { calendarDateOf } from '../../common/rules/calendar';
import {
  composePeriods,
  composeYearDefaults,
  findEditViolations,
  findFirstPeriodRefusal,
  findOpeningViolations,
  findStatementsRefusal,
  isIssueDateValid,
  isPeriodStart,
  isStatementsChangeAwaitingCeo,
  IStatements,
  IYearSpan,
  needsFirstYearConfirmation,
} from './fiscal-year.rules';

const HL = 'Hoàn Long';

const span = (year: number, startDate: string, endDate: string): IYearSpan => ({
  year,
  startDate,
  endDate,
});
const calendarYear = (year: number): IYearSpan => span(year, `${year}-01-01`, `${year}-12-31`);

/** The first refusal, as an older frontend reads it; the fields are told below. */
const firstOf = ([found]: ReturnType<typeof findOpeningViolations>) =>
  found ? { code: found.code, mentions: found.mentions } : null;
const opening = (candidate: IYearSpan, others: IYearSpan[] = []) =>
  firstOf(findOpeningViolations(candidate, others, HL));
const openingFields = (candidate: IYearSpan, others: IYearSpan[] = []) =>
  findOpeningViolations(candidate, others, HL).map(({ field, code }) => [field, code]);

describe('composeYearDefaults (UC 4.3 bước 3, 3a)', () => {
  it('3a: no year yet gives the current year from 01/01, as the first year', () => {
    expect(composeYearDefaults([], '2026-12-17')).toEqual({
      isFirstYear: true,
      year: 2026,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });
  });

  it('H03: the year after the last one, starting the day after it ends, twelve months long', () => {
    expect(composeYearDefaults([calendarYear(2026), calendarYear(2025)], '2026-12-17')).toEqual({
      isFirstYear: false,
      year: 2026 + 1,
      startDate: '2027-01-01',
      endDate: '2027-12-31',
    });
  });

  it('names the year after the end date when the last year ends in March', () => {
    expect(composeYearDefaults([span(2028, '2027-01-01', '2028-03-31')], '2026-12-17')).toEqual({
      isFirstYear: false,
      year: 2029,
      startDate: '2028-04-01',
      endDate: '2029-03-31',
    });
  });
});

describe('findOpeningViolations (UC 4.3 bước 5)', () => {
  it('H02, H03: a calendar year passes, first or next', () => {
    expect(opening(calendarYear(2025))).toBeNull();
    expect(opening(calendarYear(2026), [calendarYear(2025)])).toBeNull();
  });

  it('E43: tells every field that is wrong at once, one sentence each', () => {
    expect(openingFields(span(2030, '2028-04-01', '2029-03-31'), [calendarYear(2027)])).toEqual([
      ['year', EApiErrorCode.FiscalYearEndMismatch],
      ['startDate', EApiErrorCode.FiscalYearStartNotContiguous],
    ]);
  });

  it('E42: a start wrong twice is told 5b, not 5e', () => {
    expect(openingFields(span(2029, '2028-02-15', '2029-02-14'), [calendarYear(2027)])).toEqual([
      ['startDate', EApiErrorCode.FiscalYearStartNotContiguous],
    ]);
  });

  it('5a before 5f under the year', () => {
    expect(openingFields(span(2027, '2028-01-01', '2028-12-31'), [calendarYear(2027)])).toEqual([
      ['year', EApiErrorCode.FiscalYearTaken],
    ]);
  });

  it('R13, E44: an end date not after the start is told 5j alone, before 5c and 5d', () => {
    expect(openingFields(span(2026, '2027-01-01', '2026-11-15'))).toEqual([
      ['endDate', EApiErrorCode.FiscalYearEndNotAfterStart],
    ]);
    expect(openingFields(span(2027, '2028-01-01', '2027-11-15'), [calendarYear(2027)])).toEqual([
      ['year', EApiErrorCode.FiscalYearTaken],
      ['endDate', EApiErrorCode.FiscalYearEndNotAfterStart],
    ]);
  });

  it('5b on a year before the first one is told once, under the year', () => {
    expect(openingFields(calendarYear(2024), [calendarYear(2025)])).toEqual([
      ['year', EApiErrorCode.FiscalYearBeforeFirst],
    ]);
  });

  it('R01 (5a): the company has the year; names the company and the year', () => {
    expect(opening(calendarYear(2026), [calendarYear(2026)])).toEqual({
      code: EApiErrorCode.FiscalYearTaken,
      mentions: [HL, '2026'],
    });
  });

  it('R02 (5b): the start is not the day after the last year; names that day and the year', () => {
    expect(opening(span(2027, '2027-01-02', '2027-12-31'), [calendarYear(2026)])).toEqual({
      code: EApiErrorCode.FiscalYearStartNotContiguous,
      mentions: ['2027-01-01', '2026'],
    });
  });

  it('R03 (5b, QT-13 e): no year before the first one', () => {
    expect(opening(calendarYear(2024), [calendarYear(2026), calendarYear(2025)])).toEqual({
      code: EApiErrorCode.FiscalYearBeforeFirst,
      mentions: [HL, '2025', '2024'],
    });
  });

  it('R04 (5f): the year is not that of the end date', () => {
    expect(opening(span(2027, '2027-01-01', '2028-12-31'), [calendarYear(2026)])).toEqual({
      code: EApiErrorCode.FiscalYearEndMismatch,
      mentions: ['2027', '2028-12-31'],
    });
  });

  it('R05 (5e): a later year starts on the first day of a quarter', () => {
    const previous = span(2027, '2026-05-16', '2027-05-15');

    expect(opening(span(2028, '2027-05-16', '2028-05-15'), [previous])).toEqual({
      code: EApiErrorCode.FiscalYearStartNotQuarter,
      mentions: [],
    });
  });

  it('R06 (5c): a later year is twelve months long; names the end date that makes it so', () => {
    expect(opening(span(2027, '2027-01-01', '2027-11-30'), [calendarYear(2026)])).toEqual({
      code: EApiErrorCode.FiscalYearNotTwelveMonths,
      mentions: ['2027-12-31'],
    });
  });

  it('R07 (5d): a first year over 15 months', () => {
    expect(opening(span(2028, '2027-01-01', '2028-06-30'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearTooLong,
      mentions: [],
    });
  });

  it('R09 (5d, QT-13 d): exactly 15 months is too long, a day less ends no quarter', () => {
    expect(opening(span(2028, '2027-01-01', '2028-03-31'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearTooLong,
      mentions: [],
    });
    expect(opening(span(2028, '2027-01-01', '2028-03-30'))?.code).toBe(
      EApiErrorCode.FirstFiscalYearEndNotQuarter,
    );
  });

  it('E37: 15/10/2026 to 31/12/2027 is under 15 months', () => {
    expect(opening(span(2027, '2026-10-15', '2027-12-31'))).toBeNull();
  });

  it('R08 (5d): 89 days is too short; the year is added to the next one', () => {
    expect(opening(span(2027, '2027-10-04', '2027-12-31'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearTooShort,
      mentions: ['2028-12-31'],
    });
  });

  it('5d: the example of QT-13, a company registered on 15/11/2027', () => {
    expect(opening(span(2027, '2027-11-15', '2027-12-31'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearTooShort,
      mentions: ['2028-12-31'],
    });
    expect(opening(span(2028, '2027-11-15', '2028-12-31'))).toBeNull();
  });

  it('E41 (5d): the quarter is the one the year starts in, whatever end was typed', () => {
    expect(opening(span(2027, '2027-01-02', '2027-03-31'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearTooShort,
      mentions: ['2028-03-31'],
    });
    expect(opening(span(2028, '2027-11-15', '2028-01-31'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearTooShort,
      mentions: ['2028-12-31'],
    });
  });

  it('5d: the date named for a short year is one the screen takes', () => {
    // From the first day of a quarter, a year more would make exactly 15 months.
    expect(opening(span(2027, '2027-10-01', '2027-10-15'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearTooShort,
      mentions: ['2028-09-30'],
    });
  });

  it('R56 (5d): a year of two months from 01/01/2027 names 31/12/2027, not 14 months', () => {
    expect(opening(span(2027, '2027-01-01', '2027-02-28'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearTooShort,
      mentions: ['2027-12-31'],
    });
  });

  it('E01 (5d): 90 days, both ends counted, is allowed', () => {
    expect(opening(span(2027, '2027-10-03', '2027-12-31'))).toBeNull();
  });

  it('R09 (5d): a first year ends on the last day of a quarter; names that day', () => {
    expect(opening(span(2027, '2027-01-01', '2027-11-30'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearEndNotQuarter,
      mentions: ['2027-12-31'],
    });
  });

  it('E38: the quarter end named is the next one after the date typed', () => {
    expect(opening(span(2027, '2027-01-01', '2027-05-20'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearEndNotQuarter,
      mentions: ['2027-06-30'],
    });
  });

  it('E39 (5d): the quarter end named never makes the year 15 months long', () => {
    expect(opening(span(2028, '2027-01-01', '2028-02-15'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearEndNotQuarter,
      mentions: ['2027-12-31'],
    });
    expect(opening(span(2028, '2027-01-15', '2028-04-10'))).toEqual({
      code: EApiErrorCode.FirstFiscalYearEndNotQuarter,
      mentions: ['2028-03-31'],
    });
  });

  it('5e1: a first year may start in the middle of a month', () => {
    expect(opening(span(2028, '2027-11-15', '2028-12-31'))).toBeNull();
  });
});

describe('needsFirstYearConfirmation (5d, 5e1, QT-93 d)', () => {
  it('E02: twelve months from the first day of a quarter is saved as any year', () => {
    expect(needsFirstYearConfirmation(calendarYear(2025))).toBe(false);
    expect(needsFirstYearConfirmation(span(2028, '2027-04-01', '2028-03-31'))).toBe(false);
  });

  it('H06, E01: another length asks first', () => {
    expect(needsFirstYearConfirmation(span(2028, '2027-01-01', '2028-03-31'))).toBe(true);
    expect(needsFirstYearConfirmation(span(2027, '2027-10-03', '2027-12-31'))).toBe(true);
  });

  it('H14 (5e1): a start that is not the first day of a quarter asks first', () => {
    expect(needsFirstYearConfirmation(span(2028, '2027-11-15', '2028-12-31'))).toBe(true);
    expect(needsFirstYearConfirmation(span(2028, '2027-02-01', '2028-01-31'))).toBe(true);
  });
});

describe('findEditViolations (luồng sửa 1, 1a, 1b)', () => {
  const edit = (candidate: IYearSpan, previous: IYearSpan | null, next: IYearSpan | null) =>
    firstOf(findEditViolations(candidate, { previous, next }, HL));

  it('H08: the only year moves to another year', () => {
    expect(edit(calendarYear(2028), null, null)).toBeNull();
  });

  it('R14 (1a): the year no longer meets the next one', () => {
    expect(edit(span(2025, '2025-01-01', '2025-09-30'), null, calendarYear(2026))).toEqual({
      code: EApiErrorCode.FiscalYearGapWithNext,
      mentions: ['2025', '2026'],
    });
  });

  it('R15 (1b): the year no longer meets the one before', () => {
    expect(edit(span(2026, '2026-04-01', '2026-12-31'), calendarYear(2025), null)).toEqual({
      code: EApiErrorCode.FiscalYearGapWithPrevious,
      mentions: ['2026', '2025'],
    });
  });

  it('5a: the year number of a neighbour is taken', () => {
    expect(edit(span(2025, '2026-01-01', '2026-12-31'), calendarYear(2025), null)).toEqual({
      code: EApiErrorCode.FiscalYearTaken,
      mentions: [HL, '2025'],
    });
  });

  it('checks again as when the year was opened: 5f, then 5c for a later year, 5d for the first', () => {
    expect(edit(span(2027, '2026-01-01', '2026-12-31'), calendarYear(2025), null)?.code).toBe(
      EApiErrorCode.FiscalYearEndMismatch,
    );
    expect(edit(span(2027, '2026-01-01', '2027-03-31'), calendarYear(2025), null)).toEqual({
      code: EApiErrorCode.FiscalYearNotTwelveMonths,
      mentions: ['2026-12-31'],
    });
    expect(edit(span(2026, '2025-01-01', '2026-06-30'), null, null)?.code).toBe(
      EApiErrorCode.FirstFiscalYearTooLong,
    );
  });

  it('an end date not after the start is told before 1a', () => {
    const neighbours = { previous: null, next: calendarYear(2026) };
    expect(
      findEditViolations(span(2024, '2025-01-01', '2024-12-31'), neighbours, HL).map(
        ({ field, code }) => [field, code],
      ),
    ).toEqual([['endDate', EApiErrorCode.FiscalYearEndNotAfterStart]]);
  });

  it('tells 1b and 1a at once, each under its date', () => {
    const neighbours = { previous: calendarYear(2025), next: calendarYear(2027) };
    expect(
      findEditViolations(span(2026, '2026-04-01', '2026-11-30'), neighbours, HL).map(
        ({ field, code }) => [field, code],
      ),
    ).toEqual([
      ['startDate', EApiErrorCode.FiscalYearGapWithPrevious],
      ['endDate', EApiErrorCode.FiscalYearGapWithNext],
    ]);
  });
});

describe('composePeriods (QT-14, QT-14.1 c)', () => {
  it('H03: twelve months numbered from 1, covering the year', () => {
    const periods = composePeriods(calendarYear(2026), null);

    expect(periods).toHaveLength(12);
    expect(periods[0]).toEqual({
      number: 1,
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      isPreLocked: false,
    });
    expect(periods[11]).toEqual({
      number: 12,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      isPreLocked: false,
    });
  });

  it('H02: the periods before the first one kept on Finny are locked from the start', () => {
    const periods = composePeriods(calendarYear(2025), '2025-07-01');

    expect(periods.map(({ isPreLocked }) => isPreLocked)).toEqual([
      ...Array<boolean>(6).fill(true),
      ...Array<boolean>(6).fill(false),
    ]);
  });

  it('H06: fifteen periods for fifteen months', () => {
    const periods = composePeriods(span(2028, '2027-01-01', '2028-03-31'), '2027-01-01');

    expect(periods.map(({ number }) => number)).toEqual(
      Array.from({ length: 15 }, (_, i) => i + 1),
    );
    expect(periods[14]?.endDate).toBe('2028-03-31');
  });

  it('H14: a first period from the middle of a month to its end, then whole months', () => {
    const periods = composePeriods(span(2028, '2027-11-15', '2028-12-31'), '2027-11-15');

    expect(periods).toHaveLength(14);
    expect(periods[0]).toMatchObject({ startDate: '2027-11-15', endDate: '2027-11-30' });
    expect(periods[1]).toMatchObject({ startDate: '2027-12-01', endDate: '2027-12-31' });
  });

  it('E01: three periods for 90 days, the first from 03/10 to 31/10', () => {
    const periods = composePeriods(span(2027, '2027-10-03', '2027-12-31'), null);

    expect(periods.map(({ startDate, endDate }) => [startDate, endDate])).toEqual([
      ['2027-10-03', '2027-10-31'],
      ['2027-11-01', '2027-11-30'],
      ['2027-12-01', '2027-12-31'],
    ]);
  });

  it('follows one another with no gap, February of a leap year included', () => {
    const periods = composePeriods(calendarYear(2028), null);

    expect(periods[1]).toMatchObject({ startDate: '2028-02-01', endDate: '2028-02-29' });
  });
});

describe('isPeriodStart', () => {
  it('takes the first day of a period of the year only', () => {
    expect(isPeriodStart(calendarYear(2025), '2025-07-01')).toBe(true);
    expect(isPeriodStart(span(2028, '2027-11-15', '2028-12-31'), '2027-11-15')).toBe(true);
    expect(isPeriodStart(calendarYear(2025), '2025-07-02')).toBe(false);
    expect(isPeriodStart(calendarYear(2025), '2026-01-01')).toBe(false);
  });
});

describe('isIssueDateValid (3a, QT-87 b)', () => {
  const today = '2026-12-17';

  it('R16: the last day of the year is not after it', () => {
    expect(isIssueDateValid('2025-12-31', '2025-12-31', today)).toBe(false);
  });

  it('E05: the day after the year ends is allowed', () => {
    expect(isIssueDateValid('2026-01-01', '2025-12-31', today)).toBe(true);
  });

  it('R17: tomorrow is in the future, today is not', () => {
    expect(isIssueDateValid('2026-12-18', '2025-12-31', today)).toBe(false);
    expect(isIssueDateValid(today, '2025-12-31', today)).toBe(true);
  });

  it('E07: today is read in Viet Nam, 00:30 there being 17:30 UTC the day before', () => {
    const now = calendarDateOf(new Date('2026-12-16T17:30:00Z'));

    expect(isIssueDateValid('2026-12-17', '2025-12-31', now)).toBe(true);
  });
});

describe('findFirstPeriodRefusal (QT-14.1 a)', () => {
  const year = calendarYear(2025);
  const opened = { span: year, current: null, isSpanChanged: true };

  it('H13: anyone keeps the default, the first period of the year', () => {
    expect(
      findFirstPeriodRefusal({ ...opened, chosen: '2025-01-01', isChiefAccountant: false }),
    ).toBeNull();
  });

  it('H02: the chief accountant chooses another period of the year', () => {
    expect(
      findFirstPeriodRefusal({ ...opened, chosen: '2025-07-01', isChiefAccountant: true }),
    ).toBeNull();
  });

  it('R29: anyone else choosing another period is refused', () => {
    expect(
      findFirstPeriodRefusal({ ...opened, chosen: '2025-07-01', isChiefAccountant: false })?.code,
    ).toBe(EApiErrorCode.FirstPeriodChiefAccountantOnly);
  });

  it('a day that starts no period of the year is refused', () => {
    expect(
      findFirstPeriodRefusal({ ...opened, chosen: '2025-07-15', isChiefAccountant: true })?.code,
    ).toBe(EApiErrorCode.FirstPeriodOutsideYear);
    expect(
      findFirstPeriodRefusal({ ...opened, chosen: '2026-01-01', isChiefAccountant: true })?.code,
    ).toBe(EApiErrorCode.FirstPeriodOutsideYear);
  });

  it('H15: an edit that leaves the period and the dates alone is nobody choosing it', () => {
    expect(
      findFirstPeriodRefusal({
        span: year,
        current: '2025-07-01',
        isSpanChanged: false,
        chosen: '2025-07-01',
        isChiefAccountant: false,
      }),
    ).toBeNull();
  });

  it('C3: without the role the saved period is not moved, not even back to the first one', () => {
    const saved = { span: year, current: '2025-07-01', isSpanChanged: false };

    expect(
      findFirstPeriodRefusal({ ...saved, chosen: '2025-01-01', isChiefAccountant: false })?.code,
    ).toBe(EApiErrorCode.FirstPeriodChiefAccountantOnly);
    expect(
      findFirstPeriodRefusal({ ...saved, chosen: '2025-01-01', isChiefAccountant: true }),
    ).toBeNull();
  });

  it('C3: new dates put the period back to the first of the year, for anyone', () => {
    const moved = { span: calendarYear(2026), current: '2025-07-01', isSpanChanged: true };

    expect(
      findFirstPeriodRefusal({ ...moved, chosen: '2026-01-01', isChiefAccountant: false }),
    ).toBeNull();
    expect(
      findFirstPeriodRefusal({ ...moved, chosen: '2026-07-01', isChiefAccountant: false })?.code,
    ).toBe(EApiErrorCode.FirstPeriodChiefAccountantOnly);
  });

  it('new dates make the period chosen before a choice again', () => {
    expect(
      findFirstPeriodRefusal({
        span: calendarYear(2026),
        current: '2025-07-01',
        isSpanChanged: true,
        chosen: '2025-07-01',
        isChiefAccountant: true,
      })?.code,
    ).toBe(EApiErrorCode.FirstPeriodOutsideYear);
  });
});

describe('findStatementsRefusal (luồng sửa 3, 3a, 3b, QT-87)', () => {
  const today = '2026-12-17';
  const endDate = '2025-12-31';
  const empty = { fsIssuedOn: null, fsFileId: null };
  const filled = { fsIssuedOn: '2026-03-20', fsFileId: 'file-1' };
  const refusalOf = (asked: object, saved: IStatements): string | undefined =>
    findStatementsRefusal({ asked, saved, endDate, today })?.code;

  it('H09, H10 (3e): a first date is saved, with or without its file', () => {
    expect(refusalOf({ fsIssuedOn: '2026-03-20', fsFileId: 'file-1' }, empty)).toBeUndefined();
    expect(refusalOf({ fsIssuedOn: '2026-03-20' }, empty)).toBeUndefined();
  });

  it('R16, R17 (3a): not after the end of the year, or in the future', () => {
    expect(refusalOf({ fsIssuedOn: '2025-12-31' }, empty)).toBe(EApiErrorCode.FsIssuedOnInvalid);
    expect(refusalOf({ fsIssuedOn: '2026-12-18' }, empty)).toBe(EApiErrorCode.FsIssuedOnInvalid);
  });

  it('R19 (3b): a date once filled is never cleared', () => {
    expect(refusalOf({ fsIssuedOn: null }, filled)).toBe(EApiErrorCode.FsIssuedOnCannotClear);
  });

  it('H27, H28 (3c): a new date or a new file of a filled year passes the checks of 3a', () => {
    expect(refusalOf({ fsIssuedOn: '2026-04-05' }, filled)).toBeUndefined();
    expect(refusalOf({ fsFileId: 'file-2' }, filled)).toBeUndefined();
  });

  it('R29 (3a on the way of 3c): a new date not after the end of the year, or in the future', () => {
    expect(refusalOf({ fsIssuedOn: '2025-12-31' }, filled)).toBe(EApiErrorCode.FsIssuedOnInvalid);
    expect(refusalOf({ fsIssuedOn: '2026-12-18' }, filled)).toBe(EApiErrorCode.FsIssuedOnInvalid);
  });

  it('R20 (QT-93 h): the file of a filled year is never taken off', () => {
    expect(refusalOf({ fsFileId: null }, filled)).toBe(EApiErrorCode.FiscalYearFieldLocked);
  });

  it('H16 (issue #13): a year filled without its file takes the file, the date left alone', () => {
    const missingFile = { fsIssuedOn: '2026-03-20', fsFileId: null };

    expect(refusalOf({ fsFileId: 'file-1' }, missingFile)).toBeUndefined();
    expect(
      refusalOf({ fsIssuedOn: '2026-03-20', fsFileId: 'file-1' }, missingFile),
    ).toBeUndefined();
  });

  it('E21: a first file sent with another date passes, to wait for the CEO', () => {
    const missingFile = { fsIssuedOn: '2026-03-20', fsFileId: null };

    expect(
      refusalOf({ fsIssuedOn: '2026-03-21', fsFileId: 'file-1' }, missingFile),
    ).toBeUndefined();
  });

  it('sending back what is saved, or nothing, changes nothing', () => {
    expect(refusalOf(filled, filled)).toBeUndefined();
    expect(refusalOf({}, filled)).toBeUndefined();
    expect(refusalOf({}, empty)).toBeUndefined();
    expect(refusalOf({ fsIssuedOn: null, fsFileId: null }, empty)).toBeUndefined();
  });

  it('an end date moved to the saved issue date or past it is refused (3a)', () => {
    expect(
      findStatementsRefusal({ asked: {}, saved: filled, endDate: '2026-03-31', today })?.code,
    ).toBe(EApiErrorCode.FsIssuedOnInvalid);
  });
});

describe('isStatementsChangeAwaitingCeo (UC 4.3 ngoại lệ 3c, 3f, QT-87 c)', () => {
  const filled = { fsIssuedOn: '2026-03-20', fsFileId: 'file-1' };
  const missingFile = { fsIssuedOn: '2026-03-20', fsFileId: null };
  const awaits = (asked: object, saved: IStatements): boolean =>
    isStatementsChangeAwaitingCeo({ asked, saved });

  it('H27, H28: a filled date changed, the file replaced, or both', () => {
    expect(awaits({ fsIssuedOn: '2026-04-05' }, filled)).toBe(true);
    expect(awaits({ fsFileId: 'file-2' }, filled)).toBe(true);
    expect(awaits({ fsIssuedOn: '2026-04-05', fsFileId: 'file-2' }, filled)).toBe(true);
  });

  it('E21: a first file sent together with a new date', () => {
    expect(awaits({ fsIssuedOn: '2026-04-05', fsFileId: 'file-1' }, missingFile)).toBe(true);
  });

  it('E22 (3f): a first file alone, the first date, or the saved values send back, do not', () => {
    expect(awaits({ fsFileId: 'file-1' }, missingFile)).toBe(false);
    expect(awaits({ fsIssuedOn: '2026-03-20', fsFileId: 'file-1' }, missingFile)).toBe(false);
    expect(awaits({ fsIssuedOn: '2026-03-20' }, { fsIssuedOn: null, fsFileId: null })).toBe(false);
    expect(awaits(filled, filled)).toBe(false);
    expect(awaits({}, filled)).toBe(false);
  });
});
