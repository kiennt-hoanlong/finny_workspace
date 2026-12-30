import { EDiscrepancyResolution, EEntrySide } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IComparedAmount } from './balance-comparison.rules';
import {
  composeNightlyDay,
  composeStartedRange,
  computeDifference,
  computeDifferences,
  countOpenRows,
  IClosedLine,
  IDiscrepancyBalance,
  IMarking,
  isSameMarking,
  toSidedAmount,
} from './balance-reconciliation.rules';

const pair = (stored: number, recomputed: number): IComparedAmount => ({
  stored: new Prisma.Decimal(stored),
  recomputed: new Prisma.Decimal(recomputed),
});

const EQUAL = pair(0, 0);

describe('composeNightlyDay', () => {
  it('names the day of the last 23:00 in Viet Nam', () => {
    // 23:05 on 25/01, then 08:00 the morning after: a night made up is still that of the 25th.
    expect(composeNightlyDay(new Date('2027-01-25T16:05:00Z'))).toBe('2027-01-25');
    expect(composeNightlyDay(new Date('2027-01-26T01:00:00Z'))).toBe('2027-01-25');
    expect(composeNightlyDay(new Date('2027-01-26T16:00:00Z'))).toBe('2027-01-26');
  });

  it('takes a timer that fires a moment early for the run it is', () => {
    expect(composeNightlyDay(new Date('2027-01-26T15:59:59.900Z'))).toBe('2027-01-26');
  });
});

describe('composeStartedRange', () => {
  it('takes both days whole, in Viet Nam time', () => {
    expect(composeStartedRange('2027-01-25', '2027-01-25')).toEqual({
      gte: new Date('2027-01-24T17:00:00Z'),
      lt: new Date('2027-01-25T17:00:00Z'),
    });
  });

  it('leaves an end open', () => {
    expect(composeStartedRange(undefined, undefined)).toEqual({});
  });
});

describe('isSameMarking', () => {
  const sent: IMarking = { actorId: 'u-1', note: 'Lệch do sửa tay', storedFileIds: ['f-1', 'f-2'] };
  const marked: IClosedLine = {
    resolution: EDiscrepancyResolution.Manual,
    resolvedById: 'u-1',
    note: 'Lệch do sửa tay',
    attachments: [{ storedFileId: 'f-2' }, { storedFileId: 'f-1' }],
  };
  const lineOf = (over: Partial<IClosedLine>): IClosedLine => ({ ...marked, ...over });

  it('is the same person, note and files, whatever the order of the files', () => {
    expect(isSameMarking(marked, sent)).toBe(true);
    expect(isSameMarking(lineOf({ attachments: [] }), { ...sent, storedFileIds: [] })).toBe(true);
  });

  it.each([
    ['someone else', lineOf({ resolvedById: 'u-2' })],
    ['another note', lineOf({ note: 'Lệch do sửa tay trong cơ sở dữ liệu' })],
    ['a file fewer', lineOf({ attachments: [{ storedFileId: 'f-1' }] })],
    ['another file', lineOf({ attachments: [{ storedFileId: 'f-1' }, { storedFileId: 'f-3' }] })],
    ['a run', lineOf({ resolution: EDiscrepancyResolution.Auto, resolvedById: null, note: null })],
    ['a recalculation', lineOf({ resolution: EDiscrepancyResolution.Recalculation })],
    ['nobody yet', lineOf({ resolution: null, resolvedById: null, note: null, attachments: [] })],
  ])('is not a line closed by %s', (_name, line) => {
    expect(isSameMarking(line, sent)).toBe(false);
  });
});

describe('countOpenRows (UC 4.13 bước 8, "1 dòng lệch")', () => {
  const lineOf = (over: Partial<IDiscrepancyBalance> = {}): IDiscrepancyBalance => ({
    periodId: 'january',
    accountId: '331',
    partyKey: '-',
    employeeId: null,
    ...over,
  });
  const ofEmployee = (employeeId: string) =>
    lineOf({ accountId: '3341', partyKey: `E:${employeeId}`, employeeId });

  it('counts a balance once, however many runs found it', () => {
    expect(countOpenRows([lineOf(), lineOf(), lineOf(), lineOf()], true)).toBe(1);
  });

  it('counts each period, account and party on its own', () => {
    const lines = [
      lineOf(),
      lineOf({ periodId: 'february' }),
      lineOf({ accountId: '131' }),
      lineOf({ partyKey: 'P:minh-an' }),
    ];
    expect([countOpenRows(lines, true), countOpenRows(lines, false)]).toEqual([4, 4]);
  });

  it('counts the employees of an account as the one row whoever does not see pay has', () => {
    const night = [lineOf({ accountId: '3341' }), ofEmployee('an'), ofEmployee('binh')];
    const lines = [...night, ...night];
    expect([countOpenRows(lines, true), countOpenRows(lines, false)]).toEqual([3, 2]);
  });
});

describe('toSidedAmount', () => {
  it('writes a signed balance as a side and a size', () => {
    expect(toSidedAmount(new Prisma.Decimal(12))).toEqual({ side: EEntrySide.Debit, amount: 12 });
    expect(toSidedAmount(new Prisma.Decimal(-12))).toEqual({ side: EEntrySide.Credit, amount: 12 });
    expect(toSidedAmount(new Prisma.Decimal(-0))).toEqual({ side: EEntrySide.Debit, amount: 0 });
  });
});

describe('computeDifferences (QT-56 a, "Chênh lệch" of each pair)', () => {
  it('is recomputed minus stored, the closing balance on the side of the stored figure', () => {
    expect(
      computeDifferences({
        debit: pair(30, 20),
        credit: pair(35_400_000, 35_200_000),
        closing: pair(-35_400_000, -35_200_000),
      }),
    ).toEqual({ debit: -10, credit: -200_000, closing: -200_000 });
    // From "100 Có" to "80 Nợ".
    expect(computeDifferences({ debit: EQUAL, credit: EQUAL, closing: pair(-100, 80) })).toEqual({
      debit: 0,
      credit: 0,
      closing: -180,
    });
  });

  it('takes the side of the ledger when nothing is kept', () => {
    expect(
      computeDifferences({ debit: EQUAL, credit: pair(0, 50), closing: pair(0, -50) }),
    ).toEqual({ debit: 0, credit: 50, closing: 50 });
  });

  it('is a plain 0 for a pair that agrees, on either side', () => {
    const agreeing = computeDifferences({ debit: EQUAL, credit: EQUAL, closing: pair(-10, -10) });
    expect(Object.values(agreeing).every((difference) => Object.is(difference, 0))).toBe(true);
  });
});

describe('computeDifference (QT-56 a)', () => {
  it('is recomputed minus stored, on the side of the stored figure', () => {
    // The example of the contract: stored "35.400.000 Có", recomputed "35.200.000 Có".
    const credit = pair(35_400_000, 35_200_000);
    expect(
      computeDifference({ debit: EQUAL, credit, closing: pair(-35_400_000, -35_200_000) }),
    ).toBe(-200_000);
    expect(computeDifference({ debit: EQUAL, credit: EQUAL, closing: pair(100, 80) })).toBe(-20);
    expect(computeDifference({ debit: EQUAL, credit: EQUAL, closing: pair(-100, 80) })).toBe(-180);
  });

  it('takes the side of the ledger when nothing is kept', () => {
    expect(computeDifference({ debit: EQUAL, credit: EQUAL, closing: pair(0, -50) })).toBe(50);
    expect(computeDifference({ debit: EQUAL, credit: EQUAL, closing: pair(0, 50) })).toBe(50);
  });

  it('takes the debit, then the credit, when the closing balances agree', () => {
    const closing = pair(10, 10);
    expect(computeDifference({ debit: pair(30, 20), credit: pair(20, 10), closing })).toBe(-10);
    expect(computeDifference({ debit: EQUAL, credit: pair(20, 25), closing })).toBe(5);
  });

  it('is 0 when only a foreign amount differs', () => {
    expect(computeDifference({ debit: EQUAL, credit: EQUAL, closing: pair(10, 10) })).toBe(0);
  });
});
