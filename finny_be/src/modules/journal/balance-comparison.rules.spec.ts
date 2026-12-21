import { ACCOUNTING_CURRENCY, EDiscrepancyField } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  ACCOUNT_ROW_KEY,
  composeMismatches,
  IBalanceTurnover,
  pickComparedPeriodIds,
} from './balance-comparison.rules';

const { Debit, Credit, Closing, Foreign } = EDiscrepancyField;

type TPair = [stored: number, recomputed: number];

/** A row of one period: each pair is what is kept, then what the ledger gives. */
const row = (
  periodId: string,
  {
    debit = [0, 0],
    credit = [0, 0],
    foreignDebit = [0, 0],
    foreignCredit = [0, 0],
    ...over
  }: { debit?: TPair; credit?: TPair; foreignDebit?: TPair; foreignCredit?: TPair } & Partial<
    Pick<IBalanceTurnover, 'accountId' | 'partyKey' | 'currencyCode'>
  >,
): IBalanceTurnover => ({
  periodId,
  accountId: 'a331',
  partyKey: ACCOUNT_ROW_KEY,
  currencyCode: ACCOUNTING_CURRENCY,
  storedDebit: new Prisma.Decimal(debit[0]),
  recomputedDebit: new Prisma.Decimal(debit[1]),
  storedCredit: new Prisma.Decimal(credit[0]),
  recomputedCredit: new Prisma.Decimal(credit[1]),
  storedForeignDebit: new Prisma.Decimal(foreignDebit[0]),
  recomputedForeignDebit: new Prisma.Decimal(foreignDebit[1]),
  storedForeignCredit: new Prisma.Decimal(foreignCredit[0]),
  recomputedForeignCredit: new Prisma.Decimal(foreignCredit[1]),
  ...over,
});

/** `p1` is January 2027, `p2` February and `p3` March. */
const PERIODS = [1, 2, 3].map((month) => ({ id: `p${month}`, startDate: `2027-0${month}-01` }));
const JANUARY = '2027-01-25';
const MARCH = '2027-03-25';

const figures = (mismatches: ReturnType<typeof composeMismatches>) =>
  mismatches.map(({ periodId, mismatchedFields, closing }) => ({
    periodId,
    mismatchedFields,
    closing: [closing.stored.toNumber(), closing.recomputed.toNumber()],
  }));

describe('composeMismatches (QT-55, QT-56)', () => {
  it('gives no line for balances the ledger confirms', () => {
    expect(composeMismatches([row('p1', { credit: [5, 5] })], PERIODS, JANUARY)).toEqual([]);
  });

  it('gives one line for the period of the difference (P4-S2)', () => {
    const lines = composeMismatches(
      [row('p1', { credit: [5_200_000, 5_000_000] })],
      PERIODS,
      JANUARY,
    );

    expect(figures(lines)).toEqual([
      { periodId: 'p1', mismatchedFields: [Credit, Closing], closing: [-5_200_000, -5_000_000] },
    ]);
  });

  it('carries the difference into the periods after it, one without a row included', () => {
    const lines = composeMismatches(
      [row('p1', { debit: [100, 80] }), row('p3', { debit: [10, 10] })],
      PERIODS,
      MARCH,
    );

    expect(figures(lines)).toEqual([
      { periodId: 'p1', mismatchedFields: [Debit, Closing], closing: [100, 80] },
      { periodId: 'p2', mismatchedFields: [Closing], closing: [100, 80] },
      { periodId: 'p3', mismatchedFields: [Closing], closing: [110, 90] },
    ]);
  });

  it('stops at the period of the run, whatever other balances have after it', () => {
    const lines = composeMismatches(
      [row('p1', { credit: [5, 4] }), row('p2', { debit: [7, 0], accountId: 'a112' })],
      PERIODS,
      JANUARY,
    );

    expect(lines.map(({ accountId, periodId }) => [accountId, periodId])).toEqual([
      ['a331', 'p1'],
      ['a112', 'p2'],
    ]);
  });

  it('gives a line when both sides are off by the same amount and the closing agrees', () => {
    const lines = composeMismatches(
      [row('p1', { debit: [30, 20], credit: [30, 20] })],
      PERIODS,
      JANUARY,
    );

    expect(figures(lines)).toEqual([
      { periodId: 'p1', mismatchedFields: [Debit, Credit], closing: [0, 0] },
    ]);
  });

  it('keeps an account and its parties apart, and names the party', () => {
    const lines = composeMismatches(
      [
        row('p1', { credit: [5, 5] }),
        row('p1', { credit: [5, 4], partyKey: 'P:partner-1' }),
        row('p1', { debit: [0, 7], partyKey: 'E:employee-1', accountId: 'a141' }),
      ],
      PERIODS,
      JANUARY,
    );

    expect(lines).toEqual([
      expect.objectContaining({
        partyKey: 'P:partner-1',
        partnerId: 'partner-1',
        employeeId: null,
      }),
      expect.objectContaining({
        partyKey: 'E:employee-1',
        partnerId: null,
        employeeId: 'employee-1',
      }),
    ]);
  });

  it('gives only FOREIGN when the dong agrees and the foreign amount does not', () => {
    const [line] = composeMismatches(
      [row('p1', { debit: [25, 25], foreignDebit: [2, 1], currencyCode: 'USD' })],
      PERIODS,
      JANUARY,
    );

    expect(line?.mismatchedFields).toEqual([Foreign]);
    expect(line?.foreignDetail.map(({ currencyCode }) => currencyCode)).toEqual(['USD']);
  });

  it('adds the currencies up in dong, and tells dong kept under the wrong one', () => {
    const [line] = composeMismatches(
      [
        row('p1', { debit: [40, 25], currencyCode: 'USD' }),
        row('p1', { debit: [0, 15], currencyCode: ACCOUNTING_CURRENCY }),
      ],
      PERIODS,
      JANUARY,
    );

    expect(line?.mismatchedFields).toEqual([Foreign]);
    expect(line?.debit.stored.toNumber()).toBe(40);
    expect(line?.debit.recomputed.toNumber()).toBe(40);
  });
});

describe('pickComparedPeriodIds', () => {
  const periods = [
    { id: 'jan', startDate: '2027-01-01' },
    { id: 'feb', startDate: '2027-02-01' },
    { id: 'mar', startDate: '2027-03-01' },
  ];

  it('stops at the period of the day', () => {
    expect(pickComparedPeriodIds(periods, '2027-01-31', [])).toEqual(['jan']);
    expect(pickComparedPeriodIds(periods, '2027-02-01', [])).toEqual(['jan', 'feb']);
  });

  it('goes on to a later period that has figures', () => {
    expect(pickComparedPeriodIds(periods, '2027-01-10', [{ periodId: 'mar' }])).toEqual([
      'jan',
      'feb',
      'mar',
    ]);
  });

  it('gives none before the first period', () => {
    expect(pickComparedPeriodIds(periods, '2026-12-31', [])).toEqual([]);
  });
});
