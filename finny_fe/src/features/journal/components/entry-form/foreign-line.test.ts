import { EEntrySide, EExchangeRateType } from '@finny/shared';

import { makeAccount } from '@/test-utils';

import { EMPTY_ENTRY_LINE } from '../../form-schemas';
import {
  followEntryRate,
  getRateTypes,
  isForeignLine,
  toDong,
  toForeignState,
  withDong,
} from './foreign-line';

const USD_BANK = makeAccount({
  code: '1122',
  tracksForeignCurrency: true,
  requiresCashSource: true,
});
const RECEIVABLE = makeAccount({ code: '1311', tracksForeignCurrency: true });
const PAYABLE = makeAccount({ code: '3311', tracksForeignCurrency: true });
const EXPENSE = makeAccount({ code: '6427' });

const foreignLine = {
  ...EMPTY_ENTRY_LINE,
  rateType: EExchangeRateType.Actual,
  foreignAmount: 100.5,
  lineExchangeRate: 25_000,
  side: EEntrySide.Debit,
};

describe('foreign lines (QT-15)', () => {
  it('takes a foreign amount only on an account that tracks a foreign currency', () => {
    expect(isForeignLine(USD_BANK, 'USD')).toBe(true);
    expect(isForeignLine(EXPENSE, 'USD')).toBe(false);
    expect(isForeignLine(USD_BANK, 'VND')).toBe(false);
  });

  it('rounds the dong half up and puts it on the side of the line', () => {
    expect(toDong(100.01, 25_150.25)).toBe(2_515_277);
    expect(toDong(1.15, 10)).toBe(12);
    expect(toDong(null, 25_000)).toBeNull();
    expect(withDong(foreignLine)).toMatchObject({ debit: 2_512_500, credit: null });
    expect(withDong({ ...foreignLine, side: EEntrySide.Credit })).toMatchObject({
      debit: null,
      credit: 2_512_500,
    });
  });

  it('starts a foreign line at the rate of the entry, on the side typed, and drops it back', () => {
    const typed = { ...EMPTY_ENTRY_LINE, credit: 5 };
    const started = toForeignState(typed, true, 25_000);
    expect(started).toMatchObject({
      rateType: EExchangeRateType.Actual,
      lineExchangeRate: 25_000,
      side: EEntrySide.Credit,
    });
    expect(toForeignState(started, false, 25_000)).toMatchObject({
      rateType: null,
      foreignAmount: null,
      side: null,
    });
    expect(toForeignState(typed, false, 25_000)).toBe(typed);
  });

  it('moves only the lines at "Thực tế" to a new rate of the entry', () => {
    expect(followEntryRate(foreignLine, 26_000)).toMatchObject({
      lineExchangeRate: 26_000,
      debit: 2_613_000,
    });
    const advance = { ...foreignLine, rateType: EExchangeRateType.Advance };
    expect(followEntryRate(advance, 26_000)).toBe(advance);
  });

  it('offers "Ghi sổ" only on money out, a receivable collected and a payable paid', () => {
    const withBook = [
      EExchangeRateType.Actual,
      EExchangeRateType.Book,
      EExchangeRateType.Advance,
      EExchangeRateType.Contract,
    ];
    expect(getRateTypes(USD_BANK, EEntrySide.Credit)).toEqual(withBook);
    expect(getRateTypes(RECEIVABLE, EEntrySide.Credit)).toEqual(withBook);
    expect(getRateTypes(PAYABLE, EEntrySide.Debit)).toEqual(withBook);
    expect(getRateTypes(USD_BANK, EEntrySide.Debit)).not.toContain(EExchangeRateType.Book);
    expect(getRateTypes(PAYABLE, EEntrySide.Credit)).not.toContain(EExchangeRateType.Book);
  });
});
