import { ACCOUNTING_CURRENCY, EAccountType, EEntrySide, EExchangeRateType } from '@finny/shared';

import { foreignCashAccountFixture, makeAccount } from '@/test-utils';

import { EMPTY_ENTRY_LINE } from '../../form-schemas';
import {
  getBookDong,
  getLineRate,
  getSourceCurrency,
  hasForeignAmount,
  isFilledAtBookRate,
  isForeignLine,
  isOverBalance,
  isTypeKeptOnAccount,
  patchLine,
  pickRateType,
} from './foreign-line';

import type { TEntryLineFormValues } from '../../form-schemas';

const { Actual, Book, Advance, Contract } = EExchangeRateType;
const { Debit, Credit } = EEntrySide;

const USD_BANK = foreignCashAccountFixture;
/** Cash in dong as the chart was loaded: "Theo dõi nguyên tệ" taken from 112. */
const DONG_BANK = { ...USD_BANK, id: 'a-1121', code: '1121' };
const RECEIVABLE = { ...USD_BANK, id: 'a-131', code: '131', requiresCashSource: false };
const PAYABLE = { ...RECEIVABLE, id: 'a-331', code: '331', type: EAccountType.Liability };
const EXPENSE = makeAccount({ id: 'a-6427', code: '6427' });

const lineOf = (patch: Partial<TEntryLineFormValues>): TEntryLineFormValues => ({
  ...EMPTY_ENTRY_LINE,
  ...patch,
});

describe('the rate of a line (UC 4.2 bước 5)', () => {
  it('is its dong over its foreign amount, on either side, with six decimals', () => {
    expect(getLineRate({ foreignAmount: '1000', debit: 25_400_500, credit: null })).toBe(
      '25400.500000',
    );
    expect(getLineRate({ foreignAmount: '3', debit: null, credit: 10 })).toBe('3.333333');
  });

  it('is blank until the line has both amounts', () => {
    expect(getLineRate({ foreignAmount: null, debit: 25_400_500, credit: null })).toBeNull();
    expect(getLineRate({ foreignAmount: '0', debit: 25_400_500, credit: null })).toBeNull();
    expect(getLineRate({ foreignAmount: '1000', debit: null, credit: null })).toBeNull();
  });
});

describe('the lines that take a foreign amount', () => {
  it('are those of an account that tracks the currency, cash in dong apart', () => {
    const line = lineOf({});

    expect(isForeignLine(line, USD_BANK)).toBe(true);
    expect(isForeignLine(line, PAYABLE)).toBe(true);
    expect(isForeignLine(line, DONG_BANK)).toBe(false);
    expect(isForeignLine(line, EXPENSE)).toBe(false);
  });

  it('stay as they were saved once the account has left the chart', () => {
    expect(isForeignLine(lineOf({ rateType: Actual }), undefined)).toBe(true);
    expect(isForeignLine(lineOf({}), undefined)).toBe(false);
  });
});

describe('"Loại tỷ giá", dòng Chọn sẵn', () => {
  it.each([
    [USD_BANK, Credit, Book],
    [RECEIVABLE, Credit, Book],
    [PAYABLE, Debit, Book],
    [USD_BANK, Debit, Actual],
    [RECEIVABLE, Debit, Actual],
    [PAYABLE, Credit, Actual],
    [EXPENSE, Debit, Actual],
  ])('$0.code on $1 starts at $2', (account, side, rateType) => {
    expect(pickRateType(account, side)).toBe(rateType);
  });

  it.each([
    [Actual, false],
    [Book, false],
    [Advance, true],
    [Contract, true],
  ])('on another account, %s chosen by the user stays: %s', (rateType, isKept) => {
    expect(isTypeKeptOnAccount({ rateType, isRateTypeChosen: true })).toBe(isKept);
    expect(isTypeKeptOnAccount({ rateType, isRateTypeChosen: false })).toBe(false);
  });
});

describe('patchLine', () => {
  const inDollars = { account: USD_BANK, currencyCode: 'USD' };

  it('starts at "Thực tế" while nothing tells the side of the line', () => {
    expect(patchLine([lineOf({})], 0, {}, inDollars)).toMatchObject({
      rateType: Actual,
      isRateTypeChosen: false,
    });
  });

  it('picks the type for the side the other lines are short of', () => {
    const lines = [lineOf({ debit: 2_540_000 }), lineOf({})];

    expect(patchLine(lines, 1, {}, inDollars).rateType).toBe(Book);
    expect(patchLine([lineOf({ credit: 2_540_000 }), lineOf({})], 1, {}, inDollars).rateType).toBe(
      Actual,
    );
  });

  it('picks again for the side typed, until the user chooses a type', () => {
    const line = lineOf({ rateType: Book });

    expect(patchLine([line], 0, { debit: 5_000 }, inDollars).rateType).toBe(Actual);
    const chosen = { ...line, rateType: Advance, isRateTypeChosen: true };
    expect(patchLine([chosen], 0, { credit: 5_000 }, inDollars).rateType).toBe(Advance);
  });

  it('takes the side a posting suggestion gives', () => {
    expect(patchLine([lineOf({})], 0, {}, { ...inDollars, side: Credit }).rateType).toBe(Book);
  });

  it.each([
    ['an account in dong', { ...inDollars, account: EXPENSE }],
    ['an entry in dong', { ...inDollars, currencyCode: ACCOUNTING_CURRENCY }],
  ])('drops the foreign boxes on %s, and keeps the dong', (_case, currency) => {
    const line = lineOf({
      credit: 2_540_000,
      foreignAmount: '100',
      rateType: Advance,
      isRateTypeChosen: true,
    });

    expect(patchLine([line], 0, {}, currency)).toMatchObject({
      credit: 2_540_000,
      foreignAmount: null,
      rateType: null,
      isRateTypeChosen: false,
    });
  });
});

describe('the dong filled in at the book rate (field 11)', () => {
  const bookRate = { rate: '25400.000000', foreignBalance: '600.00', balance: 15_240_000 };

  it('are those of money paid out of a fund source at "Ghi sổ"', () => {
    const fundSource = { id: 'fs-vcb-usd', code: 'VCB02', name: 'Vietcombank USD' };
    const paid = lineOf({ rateType: Book, fundSource });

    expect(isFilledAtBookRate(paid, USD_BANK)).toBe(true);
    expect(isFilledAtBookRate({ ...paid, fundSource: null }, USD_BANK)).toBe(false);
    expect(isFilledAtBookRate({ ...paid, debit: 5_000 }, USD_BANK)).toBe(false);
    expect(isFilledAtBookRate({ ...paid, rateType: Actual }, USD_BANK)).toBe(false);
    expect(isFilledAtBookRate(paid, DONG_BANK)).toBe(false);
    // The chart is being read, could not be, or no longer offers the account.
    expect(isFilledAtBookRate(paid, undefined)).toBe(true);
  });

  it('come from a source in the currency of the entry; a line in dong takes one in dong', () => {
    expect(getSourceCurrency({ rateType: Book }, 'USD')).toBe('USD');
    expect(getSourceCurrency({ rateType: null }, 'USD')).toBe(ACCOUNTING_CURRENCY);
  });

  it('are the foreign amount at that rate, rounded to the dong', () => {
    expect(getBookDong('600', bookRate)).toBe(15_240_000);
    expect(getBookDong('100', { ...bookRate, rate: '25150.255000' })).toBe(2_515_026);
  });

  it('need an amount to be worked out of: none, or 0 as in a revaluation, has them typed', () => {
    expect([null, '0', '0.00', '0.01'].map(hasForeignAmount)).toEqual([false, false, false, true]);
  });

  it('are left to the user when the source holds less, or has no rate (5e)', () => {
    expect(isOverBalance('600', bookRate)).toBe(false);
    expect(isOverBalance('600.01', bookRate)).toBe(true);
    // Nothing is paid out yet, or it is a revaluation.
    const empty = { rate: null, foreignBalance: '0.00', balance: 0 };
    expect([null, '0', '0.01'].map((amount) => isOverBalance(amount, empty))).toEqual([
      false,
      false,
      true,
    ]);
    expect(getBookDong('600.01', bookRate)).toBeNull();
    expect(getBookDong('100', { ...bookRate, rate: null })).toBeNull();
  });
});
