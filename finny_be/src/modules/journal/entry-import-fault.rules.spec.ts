import { EEntryImportFaultCode } from '@finny/shared';
import { IMPORT_CALENDAR, importRows, TImportCells } from '../../testing/entry-import.fixtures';
import { findRowFaults, postingDayOf } from './entry-import-fault.rules';

const C = EEntryImportFaultCode;

const faultsOf = (over: TImportCells, calendar = IMPORT_CALENDAR) =>
  importRows(over)
    .flatMap((row) => findRowFaults(row, calendar))
    .map(({ code, params }) => ({ code, params }));

const RANGE = { from: '2025-07-01', to: '2026-12-31' };

describe('entry import: the days of a row (2b, 2c)', () => {
  it('goes by the document date when the posting date is empty', () => {
    const [row] = importRows({ documentDate: '05/07/2025' });
    expect(row && postingDayOf(row)).toBe('2025-07-05');
    expect(faultsOf({ documentDate: '05/07/2025' })).toEqual([]);
  });

  it('takes the last day of 2026 and the first of the range, and no day past them', () => {
    expect(faultsOf({ documentDate: '31/12/2026' })).toEqual([]);
    expect(faultsOf({ documentDate: '01/07/2025' })).toEqual([]);
    expect(faultsOf({ documentDate: '05/01/2027' })).toEqual([
      { code: C.DocumentDateOutOfRange, params: { date: '2027-01-05', ...RANGE } },
    ]);
    expect(faultsOf({ documentDate: '30/06/2025' })).toEqual([
      { code: C.DocumentDateOutOfRange, params: { date: '2025-06-30', ...RANGE } },
    ]);
  });

  it('goes by the posting date when there is one: a voucher of a locked month posted later (S1)', () => {
    expect(faultsOf({ documentDate: '30/12/2025', postingDate: '02/01/2026' })).toEqual([]);
    expect(faultsOf({ documentDate: '30/12/2025' })).toEqual([
      { code: C.PeriodLocked, params: { period: '2025-12' } },
    ]);
  });

  it('names the posting date when it is the one out of the range', () => {
    expect(faultsOf({ documentDate: '30/12/2026', postingDate: '05/01/2027' })).toEqual([
      { code: C.PostingDateOutOfRange, params: { date: '2027-01-05', ...RANGE } },
    ]);
  });

  it('leaves the document date free when a posting date is given', () => {
    expect(faultsOf({ documentDate: '15/06/2025', postingDate: '05/07/2025' })).toEqual([]);
  });

  it('refuses an empty document date and one that is no day', () => {
    const refusal = [{ code: C.DocumentDateInvalid, params: {} }];
    expect(faultsOf({ documentDate: null })).toEqual(refusal);
    expect(faultsOf({ documentDate: '2025-07-05' })).toEqual(refusal);
    expect(faultsOf({ documentDate: 45_843 })).toEqual(refusal);
  });

  it('refuses a posting date that is no day, and looks at no period then', () => {
    expect(faultsOf({ postingDate: '31/02/2026' })).toEqual([
      { code: C.PostingDateInvalid, params: {} },
    ]);
  });

  it('tells a period that is not declared (S2) from a locked one', () => {
    expect(faultsOf({ documentDate: '05/03/2026' })).toEqual([
      { code: C.PeriodNotFound, params: { date: '2026-03-05' } },
    ]);
  });

  it('finds no period for a company with nothing to catch up on', () => {
    expect(faultsOf({ documentDate: '05/07/2025' }, { ...IMPORT_CALENDAR, range: null })).toEqual([
      { code: C.PeriodNotFound, params: { date: '2025-07-05' } },
    ]);
  });
});

describe('entry import: a cell that shows an error, or a formula without its value', () => {
  it('names the column of each, and says nothing else of the same cell', () => {
    expect(
      faultsOf({
        documentDate: { error: '#REF!' },
        amount: { error: '#N/A' },
        department: { error: '' },
      }),
    ).toEqual([
      { code: C.CellInError, params: { column: 'Ngày chứng từ', error: '#REF!' } },
      { code: C.CellInError, params: { column: 'Số tiền', error: '#N/A' } },
      { code: C.FormulaWithoutValue, params: { column: 'Phòng ban' } },
    ]);
  });

  it('does not go by the document date for a posting date that is there and not read', () => {
    const over = { documentDate: '30/12/2025', postingDate: { error: '#N/A' } };
    const [row] = importRows(over);
    expect(row && postingDayOf(row)).toBeNull();
    expect(faultsOf(over)).toEqual([
      { code: C.CellInError, params: { column: 'Ngày hạch toán', error: '#N/A' } },
    ]);
  });
});

describe('entry import: the amount of a row (2d, 2q)', () => {
  it.each([0, -20_000_000, 1000.5, '-20.000', 'hai mươi', null])('refuses %s', (amount) => {
    expect(faultsOf({ amount })).toEqual([{ code: C.AmountInvalid, params: {} }]);
  });

  it('takes 15 digits, and not 16 (S5)', () => {
    expect(faultsOf({ amount: 999_999_999_999_999 })).toEqual([]);
    expect(faultsOf({ amount: '1.234.567.890.123.456' })).toEqual([
      { code: C.AmountTooLong, params: { digits: 16, max: 15 } },
    ]);
  });
});

describe('entry import: the foreign amount of a row (2q)', () => {
  const inDollars = (foreignAmount: TImportCells['foreignAmount']) =>
    faultsOf({ currency: 'USD', foreignAmount });

  it('takes two decimals, 15 digits before them, 0 and an empty cell', () => {
    expect(inDollars('1.000,50')).toEqual([]);
    expect(inDollars('999999999999999,99')).toEqual([]);
    expect(inDollars(0)).toEqual([]);
    expect(inDollars(null)).toEqual([]);
  });

  it('refuses three decimals and 16 digits', () => {
    expect(inDollars('1.000,123')).toEqual([
      {
        code: C.ForeignAmountTooManyDecimals,
        params: { value: '1000.123', decimals: 3, max: 2 },
      },
    ]);
    expect(inDollars('1234567890123456')).toEqual([
      { code: C.ForeignAmountTooLong, params: { digits: 16, max: 15 } },
    ]);
  });

  it('refuses a negative amount and text, which are no empty cell', () => {
    expect(inDollars(-10)).toEqual([{ code: C.ForeignAmountInvalid, params: { value: '-10' } }]);
    expect(inDollars('mười')).toEqual([
      { code: C.ForeignAmountInvalid, params: { value: 'mười' } },
    ]);
  });

  it('does not look at it in dong', () => {
    expect(faultsOf({ foreignAmount: 'mười' })).toEqual([]);
    expect(faultsOf({ currency: 'VND', foreignAmount: -10 })).toEqual([]);
  });
});

describe('entry import: what is too long (2q)', () => {
  it('takes each text at its limit and refuses one character more', () => {
    expect(
      faultsOf({
        documentNumber: 'P'.repeat(50),
        description: 'đ'.repeat(255),
        misaDebitAccount: '3'.repeat(20),
        creditFundSource: 'V'.repeat(30),
      }),
    ).toEqual([]);
    expect(faultsOf({ documentNumber: 'P'.repeat(62) })).toEqual([
      { code: C.DocumentNumberTooLong, params: { length: 62, max: 50 } },
    ]);
    expect(faultsOf({ description: 'đ'.repeat(300) })).toEqual([
      { code: C.DescriptionTooLong, params: { length: 300, max: 255 } },
    ]);
    for (const column of ['misaDebitAccount', 'misaCreditAccount']) {
      expect(faultsOf({ [column]: '3'.repeat(34) })).toEqual([
        { code: C.MisaAccountTooLong, params: { length: 34, max: 20 } },
      ]);
    }
    expect(faultsOf({ creditFundSource: 'V'.repeat(34) })).toEqual([
      { code: C.FundSourceTooLong, params: { length: 34, max: 30 } },
    ]);
  });

  it('says everything wrong with a row at once, each with its row', () => {
    const [, row] = importRows(
      {},
      {
        documentDate: '05/01/2027',
        description: 'x'.repeat(256),
        amount: 0,
        currency: 'USD',
        foreignAmount: -1,
      },
    );
    expect(
      row && findRowFaults(row, IMPORT_CALENDAR).map(({ rowNo, code }) => [rowNo, code]),
    ).toEqual([
      [3, C.DocumentDateOutOfRange],
      [3, C.DescriptionTooLong],
      [3, C.AmountInvalid],
      [3, C.ForeignAmountInvalid],
    ]);
  });
});
