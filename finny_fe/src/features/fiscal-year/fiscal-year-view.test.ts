import { makeFiscalYear } from '@/test-utils';

import {
  composeCreateInput,
  composeUpdateInput,
  dropStatementsWithoutDate,
  getBaseRegimeKey,
  getDatesForYear,
  getLockedDescriptionKey,
  getMonthlyPeriods,
  getPeriodLabel,
  getRowAfterDelete,
  isFsFileMissing,
  isTwelveMonths,
  toCreateFormValues,
  toEditFormValues,
} from './fiscal-year-view';

import type { IFiscalYearDefaults } from '@finny/shared';

const DEFAULTS: IFiscalYearDefaults = {
  isFirstYear: true,
  year: 2026,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  canChooseFirstPeriod: true,
};

const NO_FILES = { taxNoticeFileId: null, fsFileId: null };

describe('getMonthlyPeriods', () => {
  it('H03 cuts a calendar year into twelve months, numbered from 1', () => {
    const periods = getMonthlyPeriods('2026-01-01', '2026-12-31');

    expect(periods).toHaveLength(12);
    expect(periods[0]).toEqual({ number: 1, startDate: '2026-01-01', endDate: '2026-01-31' });
    expect(periods[11]).toEqual({ number: 12, startDate: '2026-12-01', endDate: '2026-12-31' });
  });

  it('H14 starts the first period on the start date when the year starts mid-month', () => {
    const periods = getMonthlyPeriods('2027-11-15', '2028-12-31');

    expect(periods).toHaveLength(14);
    expect(periods[0]).toEqual({ number: 1, startDate: '2027-11-15', endDate: '2027-11-30' });
    expect(periods[1]?.startDate).toBe('2027-12-01');
  });

  it('has no period for dates that make no year', () => {
    expect(getMonthlyPeriods('2026-12-31', '2026-01-01')).toEqual([]);
    expect(getMonthlyPeriods(null, '2026-01-01')).toEqual([]);
    expect(getMonthlyPeriods('2026-02-30', '2026-12-31')).toEqual([]);
  });

  it('gives up on a span no fiscal year has', () => {
    expect(getMonthlyPeriods('1000-01-01', '9999-12-31')).toEqual([]);
  });
});

describe('getPeriodLabel', () => {
  it('writes a period as mm/yyyy (Bảng 4.3 row 11)', () => {
    expect(getPeriodLabel('2025-07-01')).toBe('07/2025');
  });
});

describe('getDatesForYear', () => {
  it('3a fills the calendar year for the first year', () => {
    expect(
      getDatesForYear(2025, {
        isFirstYear: true,
        year: 2027,
        startDate: '2027-11-15',
        endDate: '2028-12-31',
      }),
    ).toEqual({ startDate: '2025-01-01', endDate: '2025-12-31' });
  });

  it('H18 keeps the start of a later year, twelve months long', () => {
    expect(
      getDatesForYear(2029, {
        isFirstYear: false,
        year: 2028,
        startDate: '2028-01-01',
        endDate: '2028-12-31',
      }),
    ).toEqual({ startDate: '2028-01-01', endDate: '2028-12-31' });
  });

  it('gives a later year saved with another length its twelve months', () => {
    expect(
      getDatesForYear(2030, {
        isFirstYear: false,
        year: 2028,
        startDate: '2027-04-01',
        endDate: '2028-06-30',
      }),
    ).toEqual({ startDate: '2027-04-01', endDate: '2028-03-31' });
  });
});

describe('getBaseRegimeKey (QT-15 a)', () => {
  it.each([
    ['2025-01-01', 'regimeConverted'],
    ['2025-12-31', 'regimeConverted'],
    ['2026-01-01', 'regime'],
    [null, 'regime'],
    // A text that is no day reads as an empty box (US-18 E07).
    ['01/13/2025', 'regime'],
  ])('E46 a year from %s reads %s', (startDate, key) => {
    expect(getBaseRegimeKey(startDate)).toBe(key);
  });
});

describe('isTwelveMonths', () => {
  it('holds for a full year only', () => {
    expect(isTwelveMonths('2027-04-01', '2028-03-31')).toBe(true);
    expect(isTwelveMonths('2027-01-01', '2028-03-31')).toBe(false);
    expect(isTwelveMonths(null, '2028-03-31')).toBe(false);
  });
});

describe('the form values', () => {
  it('H02 opens on the defaults, the first period being period 1', () => {
    expect(toCreateFormValues(DEFAULTS)).toEqual({
      year: '2026',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      firstPeriodStart: '2026-01-01',
      taxNoticeNo: '',
      taxNoticeDate: null,
      taxNoticeFile: null,
      fsIssuedOn: null,
      fsFile: null,
    });
  });

  it('H03 has no first period on a later year', () => {
    expect(toCreateFormValues({ ...DEFAULTS, isFirstYear: false }).firstPeriodStart).toBe('');
  });

  it('H05 reads a saved year back, its files by name', () => {
    const values = toEditFormValues(
      makeFiscalYear({
        taxNoticeNo: '12/TB-HL',
        taxNoticeDate: '2025-07-15',
        taxNoticeFile: { id: 'f-1', fileName: 'thong-bao.pdf', sizeBytes: 10 },
      }),
    );

    expect(values.taxNoticeNo).toBe('12/TB-HL');
    expect(values.taxNoticeFile).toEqual({ id: 'f-1', fileName: 'thong-bao.pdf', file: null });
    expect(values.firstPeriodStart).toBe('2025-07-01');
  });
});

describe('composeCreateInput', () => {
  const values = toCreateFormValues(DEFAULTS);

  it('H02 sends the first period the chief accountant chose', () => {
    expect(
      composeCreateInput({ ...values, firstPeriodStart: '2026-07-01' }, DEFAULTS, NO_FILES, false),
    ).toEqual({
      year: 2026,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      firstPeriodStart: '2026-07-01',
      taxNoticeNo: null,
      taxNoticeDate: null,
      taxNoticeFileId: null,
      fsIssuedOn: null,
      fsFileId: null,
    });
  });

  it('H13 leaves the first period out for whoever may not choose it', () => {
    const input = composeCreateInput(
      values,
      { ...DEFAULTS, canChooseFirstPeriod: false },
      NO_FILES,
      false,
    );

    expect(input).not.toHaveProperty('firstPeriodStart');
  });

  it('H06 carries the confirmation of an unusual first year, and the files', () => {
    const input = composeCreateInput(
      { ...values, taxNoticeNo: '12/TB-HL' },
      DEFAULTS,
      { taxNoticeFileId: 'f-1', fsFileId: 'f-2' },
      true,
    );

    expect(input).toMatchObject({
      taxNoticeNo: '12/TB-HL',
      taxNoticeFileId: 'f-1',
      fsFileId: 'f-2',
      isUnusualFirstYearConfirmed: true,
    });
  });
});

describe('composeUpdateInput', () => {
  const year = makeFiscalYear({ taxNoticeNo: '12/TB-HL' });

  it('H15 sends only what changed, with the version the form read', () => {
    const values = { ...toEditFormValues(year), taxNoticeNo: '15/TB-HL' };

    expect(composeUpdateInput(year, values, NO_FILES, false)).toEqual({
      expectedUpdatedAt: year.updatedAt,
      taxNoticeNo: '15/TB-HL',
    });
  });

  it('H08 sends the year and both dates when the year changes', () => {
    const values = {
      ...toEditFormValues(year),
      year: '2026',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      firstPeriodStart: '2026-01-01',
    };

    expect(composeUpdateInput(year, values, NO_FILES, false)).toEqual({
      expectedUpdatedAt: year.updatedAt,
      year: 2026,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      firstPeriodStart: '2026-01-01',
    });
  });

  it('H09 sends the issue date and its file, and takes a removed file off', () => {
    const withFile = makeFiscalYear({
      taxNoticeFile: { id: 'f-1', fileName: 'a.pdf', sizeBytes: 1 },
    });
    const values = {
      ...toEditFormValues(withFile),
      taxNoticeFile: null,
      fsIssuedOn: '2026-03-20',
    };

    expect(
      composeUpdateInput(withFile, values, { taxNoticeFileId: null, fsFileId: 'f-9' }, false),
    ).toEqual({
      expectedUpdatedAt: withFile.updatedAt,
      taxNoticeFileId: null,
      fsIssuedOn: '2026-03-20',
      fsFileId: 'f-9',
    });
  });
});

describe('getRowAfterDelete (QT-93 b)', () => {
  const rows = [
    makeFiscalYear({ id: 'y-2027', year: 2027 }),
    makeFiscalYear({ id: 'y-2026', year: 2026 }),
    makeFiscalYear({ id: 'y-2025', year: 2025 }),
  ];

  it('selects the row above', () => {
    expect(getRowAfterDelete(rows, 'y-2025')).toBe('y-2026');
  });

  it('selects the row below when the first row goes', () => {
    expect(getRowAfterDelete(rows, 'y-2027')).toBe('y-2026');
  });

  it('selects nothing when the only row goes', () => {
    expect(getRowAfterDelete(rows.slice(0, 1), 'y-2027')).toBeNull();
  });
});

describe('isFsFileMissing', () => {
  it('H10 holds for an issue date without its file', () => {
    expect(isFsFileMissing(makeFiscalYear({ fsIssuedOn: '2026-03-20' }))).toBe(true);
    expect(isFsFileMissing(makeFiscalYear())).toBe(false);
    expect(
      isFsFileMissing(
        makeFiscalYear({
          fsIssuedOn: '2026-03-20',
          fsFile: { id: 'f', fileName: 'b.pdf', sizeBytes: 1 },
        }),
      ),
    ).toBe(false);
  });
});

describe('getLockedDescriptionKey (issue #16)', () => {
  const datesLocked = { areDatesLocked: true, isFirstPeriodLocked: true };

  it.each([
    [
      '1: entries, the first period locked',
      { ...datesLocked, hasEntries: true, isFirstYear: true },
      'dialog.entriesFirstYear',
    ],
    [
      '2: entries, a year without the first period',
      { ...datesLocked, hasEntries: true, isFirstYear: false },
      'dialog.entriesYear',
    ],
    [
      '2: entries, the first period still open',
      { ...datesLocked, hasEntries: true, isFirstYear: true, isFirstPeriodLocked: false },
      'dialog.entriesYear',
    ],
    [
      '3: a period once locked, the first year',
      { ...datesLocked, isFirstYear: true },
      'dialog.lockedFirstYear',
    ],
    [
      '4: a period once locked, a later year',
      { ...datesLocked, isFirstYear: false },
      'dialog.lockedYear',
    ],
    ['6: nothing locked', {}, null],
  ])('US-14 H14 line %s', (_line, year, key) => {
    expect(getLockedDescriptionKey(makeFiscalYear(year))).toBe(key);
  });
});

describe('dropStatementsWithoutDate (Bảng 4.3 row 12)', () => {
  const picked = { id: null, fileName: 'bctc.pdf', file: new File(['pdf'], 'bctc.pdf') };
  const values = toCreateFormValues(DEFAULTS);

  it('drops a picked file when the form is saved with no issue date', () => {
    expect(dropStatementsWithoutDate({ ...values, fsFile: picked }).fsFile).toBeNull();
  });

  it('keeps the file that goes with an issue date', () => {
    const withDate = { ...values, fsIssuedOn: '2027-03-20', fsFile: picked };

    expect(dropStatementsWithoutDate(withDate)).toBe(withDate);
  });
});
