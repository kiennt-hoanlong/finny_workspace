import { ECashFlowDirection, ECashFlowIndicatorSource } from '@finny/shared';
import { cashFlowPart, savedCashLine, savedSplit } from '../../testing/cash-flow-group.fixtures';
import { findKeptGroups, renumberGroups } from './cash-flow-kept-groups.rules';
import { TCashFlowGroupLine, toCashFlowGroups } from './cash-flow-line-group';
import { ICashFlowPart, IClassifiedCashFlowPart } from './journal-cash-flow.rules';

const { Accountant } = ECashFlowIndicatorSource;
const CHOSEN = savedCashLine({ source: Accountant, indicatorId: 'b03-07' });

const lineOf = (lineNo: number, accountId: string, partnerId: string | null = null) => ({
  id: `line-${lineNo}`,
  lineNo,
  accountId,
  partnerId,
});

/** Two lines out of the bank: every cash line of these cases is on one of them. */
const CASH = [lineOf(3, 'acc-1121'), lineOf(9, 'acc-1121')];

const contraLinesOf = (parts: readonly ICashFlowPart[]) =>
  parts.map(({ contraLineNo, contraAccountId, contraPartnerId }) =>
    lineOf(contraLineNo, contraAccountId, contraPartnerId),
  );

/** One payment to a supplier on 331, from the line of the bank: `line-1` when nothing else is said. */
const payment = (contraLineNo: number, contraPartnerId: string, cashLineNo = 3) =>
  cashFlowPart({ contraLineNo, contraPartnerId, cashLineNo });

/**
 * The number of the group each part stays in; `null` where the mapping is to group it. `before`: the
 * parts the saved groups were made of, of the payment alone when left out.
 */
const keptIn = (
  parts: readonly IClassifiedCashFlowPart[],
  saved: readonly TCashFlowGroupLine[],
  { isReversal = false, before = [cashFlowPart()] } = {},
): (number | null)[] => {
  const groups = renumberGroups(
    toCashFlowGroups(saved),
    [...contraLinesOf(before), ...CASH],
    [...contraLinesOf(parts), ...CASH],
  );
  const kept = findKeptGroups(parts, groups, isReversal);
  return parts.map((part) => kept.get(part)?.groupNo ?? null);
};

describe('findKeptGroups (QT-78 g)', () => {
  it.each<[string, Partial<IClassifiedCashFlowPart>]>([
    ['as it was', {}],
    ['of another amount', { amount: 25_000_000 }],
    ['the other way', { direction: ECashFlowDirection.In }],
    ['with another partner', { contraPartnerId: 'song-hong' }],
    ['put under another line of B03 by the mapping since', { indicatorId: 'b03-06' }],
  ])('keeps the indicator an accountant chose for a payment %s', (_case, change) => {
    expect(keptIn([cashFlowPart(change)], [CHOSEN])).toEqual([1]);
  });

  it('gives back to the mapping a group on another cash line, or without one of its accounts', () => {
    const expense = { contraAccountId: 'acc-6427', contraAccountCode: '6427' };
    const both = { ...CHOSEN, contraAccountIds: ['acc-331', 'acc-6427'] };

    expect(keptIn([cashFlowPart({ cashLineNo: 4 })], [CHOSEN])).toEqual([null]);
    expect(keptIn([cashFlowPart(expense)], [CHOSEN])).toEqual([null]);
    const before = [cashFlowPart(), cashFlowPart({ ...expense, contraLineNo: 2 })];
    expect(keptIn([cashFlowPart()], [both], { before })).toEqual([null]);
    expect(keptIn(before, [both], { before })).toEqual([1, 1]);
  });

  it.each<[string, (number | null)[], Partial<IClassifiedCashFlowPart>[]]>([
    ['as it was', [1], [{}]],
    ['with another partner', [1], [{ contraPartnerId: 'song-hong' }]],
    ['in two lines', [1, 1], [{ amount: 15_000_000 }, { contraLineNo: 2, amount: 5_000_000 }]],
    ['of another amount', [null], [{ amount: 25_000_000 }]],
    ['the other way', [null], [{ direction: ECashFlowDirection.In }]],
    [
      'to two partners',
      [null, null],
      [
        { contraPartnerId: 'song-hong', amount: 15_000_000 },
        { contraPartnerId: 'an-phat', contraLineNo: 2, amount: 5_000_000 },
      ],
    ],
  ])('keeps a split only while its parts add up to the payment: %s', (_case, kept, changes) => {
    const parts = changes.map((change) => cashFlowPart(change));
    expect(keptIn(parts, savedSplit([12_000_000, 8_000_000]))).toEqual(kept);
  });

  it('keeps a split for the line that has all of its money, the other gone to a new partner', () => {
    const before = [
      cashFlowPart({ amount: 12_000_000 }),
      cashFlowPart({ contraLineNo: 2, amount: 8_000_000 }),
    ];
    const parts = [
      cashFlowPart(),
      cashFlowPart({ contraLineNo: 2, contraPartnerId: 'an-phat', amount: 8_000_000 }),
    ];

    expect(keptIn(parts, savedSplit([15_000_000, 5_000_000]), { before })).toEqual([1, null]);
  });

  it('puts the split of a payment on two accounts back together once they have two partners', () => {
    const debt = cashFlowPart({ amount: 15_000_000 });
    const expense = cashFlowPart({
      contraLineNo: 2,
      contraAccountId: 'acc-6427',
      contraAccountCode: '6427',
      amount: 5_000_000,
    });
    const saved = savedSplit([12_000_000, 8_000_000], {
      contraAccountIds: ['acc-331', 'acc-6427'],
    });
    const before = [debt, expense];

    expect(keptIn(before, saved, { before })).toEqual([1, 1]);
    expect(keptIn([debt, { ...expense, contraPartnerId: 'song-hong' }], saved, { before })).toEqual(
      [null, null],
    );
  });

  it('keeps every group of a reversal while its money is the same, chosen or not (QT-78 f)', () => {
    const isReversal = true;
    const less = cashFlowPart({ amount: 15_000_000 });
    const toAnother = cashFlowPart({ contraPartnerId: 'song-hong' });
    expect(keptIn([cashFlowPart()], [savedCashLine()])).toEqual([null]);
    expect(keptIn([cashFlowPart()], [savedCashLine()], { isReversal })).toEqual([1]);
    expect(keptIn([toAnother], [savedCashLine()], { isReversal })).toEqual([1]);
    expect(keptIn([less], [savedCashLine()], { isReversal })).toEqual([null]);
  });
});

describe('findKeptGroups with several suppliers on a cash line: a choice reaches no other payment', () => {
  /** The supplier on each contra line, by its number; `*` where an accountant chose for them. */
  type TSuppliers = Record<number, string>;

  const paymentsOf = (suppliers: TSuppliers) =>
    Object.entries(suppliers).map(([lineNo, partnerId]) =>
      payment(Number(lineNo), partnerId.replace('*', '')),
    );

  /** One group for each supplier, numbered in the order of the lines. */
  const groupsOf = (suppliers: TSuppliers) =>
    Object.values(suppliers).map((partnerId, index) =>
      savedCashLine({
        ...(partnerId.startsWith('*') ? { source: Accountant, indicatorId: 'b03-21' } : {}),
        id: `cf-${index + 1}`,
        groupNo: index + 1,
        contraPartnerId: partnerId.replace('*', ''),
      }),
    );

  it.each<[string, before: TSuppliers, after: TSuppliers, kept: (number | null)[]]>([
    [
      'the same partner first, on whatever line',
      { 1: '*minh-an', 2: '*song-hong' },
      { 1: 'song-hong', 2: 'minh-an' },
      [2, 1],
    ],
    ['a second supplier added', { 1: '*minh-an' }, { 1: 'minh-an', 2: 'song-hong' }, [1, null]],
    [
      'both with another partner',
      { 1: '*minh-an', 2: 'song-hong' },
      { 1: 'an-phat', 2: 'thang-long' },
      [1, null],
    ],
    [
      'the one chosen for taken away, the other with another partner',
      { 1: '*minh-an', 2: 'song-hong' },
      { 2: 'an-phat' },
      [null],
    ],
    [
      'the other taken away, the one chosen for with another partner',
      { 1: 'minh-an', 2: '*song-hong' },
      { 2: 'an-phat' },
      [2],
    ],
    [
      'another partner, below a new line',
      { 2: '*minh-an' },
      { 1: 'song-hong', 2: 'an-phat' },
      [null, 1],
    ],
    [
      'both with one partner: with the choice made for one of them',
      { 1: 'minh-an', 2: '*song-hong' },
      { 1: 'an-phat', 2: 'an-phat' },
      [2, 2],
    ],
    ['a new line in place of the one taken away', { 1: '*minh-an' }, { 4: 'an-phat' }, [1]],
    [
      'two new lines in its place: one of them only',
      { 1: '*minh-an' },
      { 4: 'an-phat', 5: 'song-hong' },
      [1, null],
    ],
    [
      'a line whose old partner is on a new one, beside a choice whose line is gone',
      { 1: '*minh-an', 2: 'song-hong' },
      { 2: 'an-phat', 4: 'song-hong' },
      [null, null],
    ],
    [
      'a new line, while the one chosen for went to the partner of the other',
      { 1: '*minh-an', 2: 'song-hong' },
      { 1: 'song-hong', 2: 'song-hong', 4: 'an-phat' },
      [null, null, null],
    ],
    [
      'the partner chosen for, now on a new line, and not another partner on the line of before',
      { 1: '*minh-an' },
      { 1: 'song-hong', 4: 'minh-an' },
      [null, 1],
    ],
    [
      'two suppliers of a draft merged into one since: with the choice made for one of them',
      { 1: 'minh-an', 2: '*minh-an' },
      { 1: 'minh-an', 2: 'minh-an' },
      [2, 2],
    ],
  ])('%s', (_case, before, after, kept) => {
    expect(keptIn(paymentsOf(after), groupsOf(before), { before: paymentsOf(before) })).toEqual(
      kept,
    );
  });

  it.each<[string, after: TSuppliers, kept: (number | null)[]]>([
    ['both corrected', { 1: 'an-phat', 2: 'thang-long' }, [1, 1]],
    ['one of them corrected', { 1: 'minh-an', 2: 'an-phat' }, [1, 1]],
    [
      'one of them corrected, above a new line',
      { 1: 'minh-an', 2: 'an-phat', 4: 'thang-long' },
      [1, 1, null],
    ],
  ])('but every line of its own keeps it, whatever their partners: %s', (_case, after, kept) => {
    const before = paymentsOf({ 1: 'minh-an', 2: 'minh-an' });
    const saved = groupsOf({ 1: '*minh-an' });

    expect(keptIn(paymentsOf(after), saved, { before })).toEqual(kept);
    expect(keptIn(paymentsOf(after), saved, { before, isReversal: true })).toEqual(kept);
  });

  it('goes before the split of another payment, once both are to one partner', () => {
    const before = paymentsOf({ 1: 'minh-an', 2: 'song-hong' });
    const [, chosen] = groupsOf({ 1: 'minh-an', 2: '*song-hong' });
    if (chosen === undefined) throw new Error('No groups');
    const saved = [...savedSplit([12_000_000, 8_000_000]), chosen];

    expect(keptIn(paymentsOf({ 1: 'an-phat', 2: 'an-phat' }), saved, { before })).toEqual([2, 2]);
  });

  it('stays with its cash line when the suppliers trade places between two of them', () => {
    const [chosen] = groupsOf({ 1: '*minh-an' });
    const [other] = groupsOf({ 2: 'song-hong' });
    if (chosen === undefined || other === undefined) throw new Error('No groups');
    const second = {
      ...other,
      id: 'cf-9',
      journalLineId: 'line-9',
      journalLine: { ...other.journalLine, lineNo: 9 },
    };
    const before = [payment(1, 'minh-an'), payment(2, 'song-hong', 9)];
    const after = [payment(2, 'song-hong'), payment(1, 'minh-an', 9)];
    expect(keptIn(before, [chosen, second], { before })).toEqual([1, null]);
    expect(keptIn(after, [chosen, second], { before })).toEqual([1, null]);
  });
});

describe('renumberGroups', () => {
  const groups = toCashFlowGroups([
    savedCashLine({
      // As a reversal has them: the numbers of the lines of its original.
      sources: [
        {
          cashLineNo: 3,
          contraLineNo: 2,
          contraAccountId: 'acc-331',
          amount: 20_000_000,
          mappingRowId: null,
          mappingLabel: null,
        },
      ],
    }),
  ]);
  const cash = lineOf(3, 'acc-1121');
  const contra = lineOf(1, 'acc-331', 'minh-an');
  const fee = lineOf(2, 'acc-6427', 'minh-an');

  it('finds the lines of a group by what they were, at the numbers they have now', () => {
    const now = [
      { ...fee, lineNo: 1 },
      { ...cash, lineNo: 2 },
      { ...contra, lineNo: 4, partnerId: 'an-phat' },
    ];
    expect(renumberGroups(groups, [contra, fee, cash], now)).toMatchObject([
      { key: 'line-3:1', lineNo: 2, contraLineNos: [4] },
    ]);
    expect(renumberGroups(groups, [contra, fee, cash], [fee, cash])).toMatchObject([
      { lineNo: 3, contraLineNos: [] },
    ]);
  });

  it('leaves out a group whose line is gone, or on another account', () => {
    expect(renumberGroups(groups, [contra, cash], [contra])).toEqual([]);
    expect(
      renumberGroups(groups, [contra, cash], [contra, { ...cash, accountId: 'acc-1111' }]),
    ).toEqual([]);
  });
});
