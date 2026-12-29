import { EBooksVersion, ELedgerPartnerScope } from '@finny/shared';

import {
  accountLedgerSearchParams,
  movePeriodRange,
  resolveLedgerDays,
  resolvePeriodRange,
  toAccountLedgerRequest,
} from './search-params';

import type { IAccountingOverviewPeriod } from '@finny/shared';

const period = (month: string): IAccountingOverviewPeriod => ({
  id: `ap-${month}`,
  fiscalYear: Number(month.slice(0, 4)),
  startDate: `${month}-01`,
  endDate: `${month}-28`,
  isLocked: false,
});

const FEBRUARY = period('2027-02');
const JANUARY = period('2027-01');
const DECEMBER = period('2026-12');
// Newest first, as the overview gives them.
const PERIODS = [FEBRUARY, JANUARY, DECEMBER];
const NOTHING = { fromPeriod: null, toPeriod: null };

describe('resolvePeriodRange', () => {
  it('opens on the current period when the address names none', () => {
    expect(resolvePeriodRange(PERIODS, JANUARY.id, NOTHING)).toEqual({
      from: JANUARY,
      to: JANUARY,
    });
  });

  it('opens on the newest period when the company has no current one', () => {
    expect(resolvePeriodRange(PERIODS, null, NOTHING)).toEqual({ from: FEBRUARY, to: FEBRUARY });
  });

  it('takes the two ends the address names', () => {
    const asked = { fromPeriod: DECEMBER.id, toPeriod: FEBRUARY.id };

    expect(resolvePeriodRange(PERIODS, JANUARY.id, asked)).toEqual({
      from: DECEMBER,
      to: FEBRUARY,
    });
  });

  it('gives an end left out, or not of the company, the other end', () => {
    expect(
      resolvePeriodRange(PERIODS, JANUARY.id, { fromPeriod: DECEMBER.id, toPeriod: null }),
    ).toEqual({ from: DECEMBER, to: DECEMBER });
    expect(
      resolvePeriodRange(PERIODS, JANUARY.id, { fromPeriod: 'ap-unknown', toPeriod: FEBRUARY.id }),
    ).toEqual({ from: FEBRUARY, to: FEBRUARY });
  });

  it('swaps two ends given the wrong way round', () => {
    const asked = { fromPeriod: FEBRUARY.id, toPeriod: DECEMBER.id };

    expect(resolvePeriodRange(PERIODS, JANUARY.id, asked)).toEqual({
      from: DECEMBER,
      to: FEBRUARY,
    });
  });

  it('has no range for a company without a period', () => {
    expect(resolvePeriodRange([], null, NOTHING)).toBeNull();
  });
});

describe('movePeriodRange', () => {
  const range = { from: JANUARY, to: JANUARY };

  it('moves one end and leaves the other when they stay in order', () => {
    expect(movePeriodRange(range, 'from', DECEMBER)).toEqual({
      fromPeriod: DECEMBER.id,
      toPeriod: JANUARY.id,
    });
    expect(movePeriodRange(range, 'to', FEBRUARY)).toEqual({
      fromPeriod: JANUARY.id,
      toPeriod: FEBRUARY.id,
    });
  });

  it('brings the other end along when the order would break', () => {
    expect(movePeriodRange(range, 'from', FEBRUARY)).toEqual({
      fromPeriod: FEBRUARY.id,
      toPeriod: FEBRUARY.id,
    });
    expect(movePeriodRange(range, 'to', DECEMBER)).toEqual({
      fromPeriod: DECEMBER.id,
      toPeriod: DECEMBER.id,
    });
  });
});

describe('resolveLedgerDays', () => {
  const NO_DAYS = { from: null, to: null };

  it('opens on the days of the current period when the address names none', () => {
    expect(resolveLedgerDays(PERIODS, JANUARY.id, NO_DAYS)).toEqual({
      from: '2027-01-01',
      to: '2027-01-28',
    });
  });

  it('keeps the days of the address, an end left out taken from the period of the other', () => {
    expect(
      resolveLedgerDays(PERIODS, JANUARY.id, { from: '2027-01-10', to: '2027-01-24' }),
    ).toEqual({ from: '2027-01-10', to: '2027-01-24' });
    expect(resolveLedgerDays(PERIODS, DECEMBER.id, { from: '2027-01-10', to: null })).toEqual({
      from: '2027-01-10',
      to: '2027-01-28',
    });
    expect(resolveLedgerDays(PERIODS, DECEMBER.id, { from: null, to: '2027-01-24' })).toEqual({
      from: '2027-01-01',
      to: '2027-01-24',
    });
  });

  it('swaps days given the wrong way round', () => {
    expect(
      resolveLedgerDays(PERIODS, JANUARY.id, { from: '2027-01-24', to: '2027-01-10' }),
    ).toEqual({ from: '2027-01-10', to: '2027-01-24' });
  });

  it('has no days for a company without periods and an address without days', () => {
    expect(resolveLedgerDays([], null, NO_DAYS)).toBeNull();
    expect(resolveLedgerDays([], null, { from: '2027-01-01', to: '2027-01-31' })).toEqual({
      from: '2027-01-01',
      to: '2027-01-31',
    });
  });
});

describe('the days of a ledger in the address', () => {
  it('reads a day of the calendar and drops anything else', () => {
    const { from } = accountLedgerSearchParams;
    expect(from.parse('2027-01-31')).toBe('2027-01-31');
    expect(['2027-01-', '2027-02-30', '31/01/2027', ''].map((text) => from.parse(text))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('toAccountLedgerRequest', () => {
  const DAYS = { from: '2027-01-01', to: '2027-01-31' };
  const PAYABLES = {
    version: EBooksVersion.Original,
    account: 'acc-331',
    partner: 'pt-150',
    cashSource: null,
  };

  it('asks for nothing until there is an account and days', () => {
    expect(
      toAccountLedgerRequest({ ...PAYABLES, account: null, q: '', partnerScope: 'kept' }, DAYS),
    ).toBeNull();
    expect(toAccountLedgerRequest({ ...PAYABLES, q: '', partnerScope: 'kept' }, null)).toBeNull();
  });

  it('sends the search trimmed and the partner, and leaves out what is empty', () => {
    expect(
      toAccountLedgerRequest({ ...PAYABLES, q: '  ', partner: null, partnerScope: 'kept' }, DAYS),
    ).toEqual({ accountId: 'acc-331', ...DAYS });
    expect(
      toAccountLedgerRequest({ ...PAYABLES, q: ' Minh An ', partnerScope: 'kept' }, DAYS),
    ).toEqual({ accountId: 'acc-331', ...DAYS, q: 'Minh An', partnerId: 'pt-150' });
  });

  it('asks for the lines of that very partner by original code, and only with a partner', () => {
    expect(toAccountLedgerRequest({ ...PAYABLES, q: '', partnerScope: 'original' }, DAYS)).toEqual({
      accountId: 'acc-331',
      ...DAYS,
      partnerId: 'pt-150',
      partnerScope: ELedgerPartnerScope.OriginalOnly,
    });
    expect(
      toAccountLedgerRequest({ ...PAYABLES, q: '', partner: null, partnerScope: 'original' }, DAYS),
    ).toEqual({ accountId: 'acc-331', ...DAYS });
  });

  it('asks for the lines of one cash source', () => {
    expect(
      toAccountLedgerRequest(
        { ...PAYABLES, q: '', partner: null, partnerScope: 'kept', cashSource: 'fs-vcb' },
        DAYS,
      ),
    ).toEqual({ accountId: 'acc-331', ...DAYS, fundSourceId: 'fs-vcb' });
  });

  it('asks for the MISA version of the books by name, and for the original one by none', () => {
    const ask = { ...PAYABLES, q: '', partner: null, partnerScope: 'kept' as const };

    expect(toAccountLedgerRequest({ ...ask, version: EBooksVersion.Misa }, DAYS)).toEqual({
      accountId: 'acc-331',
      ...DAYS,
      version: EBooksVersion.Misa,
    });
    expect(toAccountLedgerRequest(ask, DAYS)).toEqual({ accountId: 'acc-331', ...DAYS });
  });
});
