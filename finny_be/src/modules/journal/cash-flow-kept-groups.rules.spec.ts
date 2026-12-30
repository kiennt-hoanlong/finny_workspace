import { ECashFlowDirection, ECashFlowIndicatorSource } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  cashFlowPart,
  cashFlowSource,
  savedCashLine,
  savedSplit,
} from '../../testing/cash-flow-group.fixtures';
import { findKeptGroups, renumberGroups } from './cash-flow-kept-groups.rules';
import { TCashFlowGroupLine, toCashFlowGroups } from './cash-flow-line-group';
import { ICashFlowPart, IClassifiedCashFlowPart } from './journal-cash-flow.rules';

const { Accountant } = ECashFlowIndicatorSource;
const CHOSEN = savedCashLine({ source: Accountant, indicatorId: 'b03-07' });

const lineOf = (lineNo: number, accountId: string) => ({ id: `line-${lineNo}`, lineNo, accountId });

/** Two lines out of the bank: every cash line of these cases is on one of them. */
const CASH = [lineOf(3, 'acc-1121'), lineOf(9, 'acc-1121')];

const contraLinesOf = (parts: readonly ICashFlowPart[]) =>
  parts.map(({ contraLineNo, contraAccountId }) => lineOf(contraLineNo, contraAccountId));

/** The partners that are companies of the group. */
const GROUP = ['hoan-long', 'mindra'];

/** One payment to a partner on 331, from the line of the bank: `line-1` when nothing else is said. */
const payment = (contraLineNo: number, contraPartnerId: string, cashLineNo = 3) =>
  cashFlowPart({
    contraLineNo,
    contraPartnerId,
    cashLineNo,
    isInternal: GROUP.includes(contraPartnerId),
  });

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
      [1, 1],
      [
        { contraPartnerId: 'song-hong', amount: 15_000_000 },
        { contraPartnerId: 'an-phat', contraLineNo: 2, amount: 5_000_000 },
      ],
    ],
    [
      'one part of it to a company of the group, which makes it two cash lines',
      [null, null],
      [
        { contraPartnerId: 'hoan-long', isInternal: true, amount: 15_000_000 },
        { contraPartnerId: 'an-phat', contraLineNo: 2, amount: 5_000_000 },
      ],
    ],
  ])('keeps a split only while its parts add up to the payment: %s', (_case, kept, changes) => {
    const parts = changes.map((change) => cashFlowPart(change));
    expect(keptIn(parts, savedSplit([12_000_000, 8_000_000]))).toEqual(kept);
  });

  it('gives up a split once its lines move more, though one of them has all of its money', () => {
    const before = [
      cashFlowPart({ amount: 12_000_000 }),
      cashFlowPart({ contraLineNo: 2, amount: 8_000_000 }),
    ];
    const parts = [
      cashFlowPart(),
      cashFlowPart({ contraLineNo: 2, contraPartnerId: 'an-phat', amount: 8_000_000 }),
    ];
    const sources = [1, 2].map((contraLineNo) => cashFlowSource({ contraLineNo }));

    expect(keptIn(parts, savedSplit([15_000_000, 5_000_000], { sources }), { before })).toEqual([
      null,
      null,
    ]);
  });

  it('keeps the split of a payment on two accounts while neither is to a company of the group alone', () => {
    const debt = cashFlowPart({ amount: 15_000_000 });
    const expense = cashFlowPart({
      contraLineNo: 2,
      contraAccountId: 'acc-6427',
      contraAccountCode: '6427',
      amount: 5_000_000,
    });
    const saved = savedSplit([12_000_000, 8_000_000], {
      contraAccountIds: ['acc-331', 'acc-6427'],
      sources: [
        cashFlowSource({ amount: 15_000_000 }),
        cashFlowSource({ contraLineNo: 2, contraAccountId: 'acc-6427', amount: 5_000_000 }),
      ],
    });
    const before = [debt, expense];
    const paidTo = (contraPartnerId: string) => [
      debt,
      { ...expense, contraPartnerId, isInternal: GROUP.includes(contraPartnerId) },
    ];

    expect(keptIn(before, saved, { before })).toEqual([1, 1]);
    expect(keptIn(paidTo('song-hong'), saved, { before })).toEqual([1, 1]);
    expect(keptIn(paidTo('hoan-long'), saved, { before })).toEqual([null, null]);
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

  it('gives money of its own in a reversal to the mapping, like that of any entry', () => {
    const sources = [cashFlowSource({ origin: '' })];
    const isReversal = true;
    expect(keptIn([cashFlowPart()], [savedCashLine({ sources })], { isReversal })).toEqual([null]);
    expect(keptIn([cashFlowPart()], [{ ...CHOSEN, sources }], { isReversal })).toEqual([1]);
  });
});

describe('findKeptGroups with several partners on a cash line: a choice stays with its lines', () => {
  /** The partner on each contra line, by its number. */
  type TPartners = Record<number, string>;
  /** A group of before: the partners of its lines, and whether an accountant chose its indicator. */
  interface IBefore {
    lines: TPartners;
    isChosen?: boolean;
  }

  const paymentsOf = (partners: TPartners) =>
    Object.entries(partners).map(([lineNo, partnerId]) => payment(Number(lineNo), partnerId));

  /** The groups as they are saved, numbered in their order, 20.000.000 for each line. */
  const savedOf = (groups: readonly IBefore[]) =>
    groups.map(({ lines, isChosen = false }, index) => {
      const partners = Object.values(lines);
      const [first = null] = partners;
      const isInternal = first !== null && GROUP.includes(first);
      const isOne = partners.every((partnerId) => partnerId === first);
      // Each chosen by itself, one minute after the other.
      const editedAt = new Date(Date.UTC(2027, 0, 5, 3, index));
      return savedCashLine({
        ...(isChosen ? { source: Accountant, indicatorId: 'b03-21', editedAt } : {}),
        id: `cf-${index + 1}`,
        groupNo: index + 1,
        amount: new Prisma.Decimal(20_000_000 * partners.length),
        contraPartnerId: isOne || isInternal ? first : null,
        contraPartner: { internalCompanyId: isInternal ? first : null },
        sources: Object.keys(lines).map((lineNo) =>
          cashFlowSource({ contraLineNo: Number(lineNo) }),
        ),
      });
    });

  const keptOf = (groups: readonly IBefore[], after: TPartners, isReversal = false) =>
    keptIn(paymentsOf(after), savedOf(groups), {
      before: groups.flatMap(({ lines }) => paymentsOf(lines)),
      isReversal,
    });

  it.each<[string, before: IBefore[], after: TPartners, kept: (number | null)[]]>([
    [
      'a second supplier added',
      [{ lines: { 1: 'minh-an' }, isChosen: true }],
      { 1: 'minh-an', 2: 'song-hong' },
      [1, 1],
    ],
    [
      'two suppliers, one of them another one now',
      [{ lines: { 1: 'minh-an', 2: 'song-hong' }, isChosen: true }],
      { 1: 'minh-an', 2: 'an-phat' },
      [1, 1],
    ],
    [
      'another partner, below a new line',
      [{ lines: { 2: 'minh-an' }, isChosen: true }],
      { 1: 'song-hong', 2: 'an-phat' },
      [1, 1],
    ],
    [
      'a new line in place of the one taken away',
      [{ lines: { 1: 'minh-an' }, isChosen: true }],
      { 4: 'an-phat' },
      [1],
    ],
    [
      'two new lines in its place',
      [{ lines: { 1: 'minh-an' }, isChosen: true }],
      { 4: 'an-phat', 5: 'song-hong' },
      [1, 1],
    ],
    [
      'the partner chosen for, now on a new line, and another partner on the line of before',
      [{ lines: { 1: 'minh-an' }, isChosen: true }],
      { 1: 'song-hong', 4: 'minh-an' },
      [1, 1],
    ],
    [
      'one of its lines now to a company of the group: with both',
      [{ lines: { 1: 'minh-an', 2: 'song-hong' }, isChosen: true }],
      { 1: 'minh-an', 2: 'hoan-long' },
      [1, 1],
    ],
    [
      'a new line to a company of the group beside it: not with that one',
      [{ lines: { 1: 'minh-an' }, isChosen: true }],
      { 1: 'minh-an', 4: 'hoan-long' },
      [1, null],
    ],
    [
      'such a line in place of the one taken away',
      [{ lines: { 1: 'minh-an' }, isChosen: true }],
      { 4: 'hoan-long' },
      [1],
    ],
    [
      'two new lines in its place: with the one of its mark',
      [{ lines: { 1: 'minh-an' }, isChosen: true }],
      { 4: 'hoan-long', 5: 'song-hong' },
      [null, 1],
    ],
    [
      'new lines beside a cash line of each mark: each with its own',
      [{ lines: { 1: 'minh-an' }, isChosen: true }, { lines: { 2: 'hoan-long' } }],
      { 1: 'minh-an', 2: 'hoan-long', 4: 'song-hong', 5: 'mindra' },
      [1, null, 1, null],
    ],
    [
      'the partners of both marks trading places: with its money',
      [{ lines: { 1: 'hoan-long' } }, { lines: { 2: 'song-hong' }, isChosen: true }],
      { 1: 'song-hong', 2: 'hoan-long' },
      [null, 2],
    ],
    [
      'its partner now the company of the group on the other line: with its money',
      [{ lines: { 1: 'hoan-long' } }, { lines: { 2: 'song-hong' }, isChosen: true }],
      { 1: 'hoan-long', 2: 'hoan-long' },
      [null, 2],
    ],
    [
      'a new line to the partner of two cash lines: with neither',
      [{ lines: { 1: 'hoan-long' }, isChosen: true }, { lines: { 2: 'hoan-long' } }],
      { 1: 'hoan-long', 2: 'hoan-long', 4: 'hoan-long' },
      [1, null, null],
    ],
    [
      'a partner on two cash lines, one of them of another partner too: each line on its own',
      [{ lines: { 1: 'minh-an', 2: 'song-hong' }, isChosen: true }, { lines: { 4: 'minh-an' } }],
      { 1: 'minh-an', 2: 'song-hong', 4: 'minh-an' },
      [1, 1, null],
    ],
  ])('%s', (_case, before, after, kept) => {
    expect(keptOf(before, after)).toEqual(kept);
  });

  /** As they were cut before QT-78 b: one cash line for each supplier. */
  it.each<[string, before: IBefore[], after: TPartners, kept: (number | null)[]]>([
    [
      'the suppliers trading places',
      [
        { lines: { 1: 'minh-an' }, isChosen: true },
        { lines: { 2: 'song-hong' }, isChosen: true },
      ],
      { 1: 'song-hong', 2: 'minh-an' },
      [1, 2],
    ],
    [
      'both with another partner',
      [{ lines: { 1: 'minh-an' }, isChosen: true }, { lines: { 2: 'song-hong' } }],
      { 1: 'an-phat', 2: 'thang-long' },
      [1, null],
    ],
    [
      'the one chosen for taken away, the other with another partner',
      [{ lines: { 1: 'minh-an' }, isChosen: true }, { lines: { 2: 'song-hong' } }],
      { 2: 'an-phat' },
      [null],
    ],
    [
      'the other taken away, the one chosen for with another partner',
      [{ lines: { 1: 'minh-an' } }, { lines: { 2: 'song-hong' }, isChosen: true }],
      { 2: 'an-phat' },
      [2],
    ],
    [
      'both with one partner',
      [{ lines: { 1: 'minh-an' } }, { lines: { 2: 'song-hong' }, isChosen: true }],
      { 1: 'an-phat', 2: 'an-phat' },
      [null, 2],
    ],
    [
      'a line whose old partner is on a new one, beside a choice whose line is gone',
      [{ lines: { 1: 'minh-an' }, isChosen: true }, { lines: { 2: 'song-hong' } }],
      { 2: 'an-phat', 4: 'song-hong' },
      [null, null],
    ],
    [
      'a new line, while the one chosen for went to the partner of the other',
      [{ lines: { 1: 'minh-an' }, isChosen: true }, { lines: { 2: 'song-hong' } }],
      { 1: 'song-hong', 2: 'song-hong', 4: 'an-phat' },
      [1, null, null],
    ],
    [
      'a new line to the supplier chosen for',
      [{ lines: { 1: 'minh-an' }, isChosen: true }, { lines: { 2: 'song-hong' } }],
      { 1: 'minh-an', 2: 'song-hong', 4: 'minh-an' },
      [1, null, 1],
    ],
    [
      'two suppliers of a draft merged into one since',
      [{ lines: { 1: 'minh-an' } }, { lines: { 2: 'minh-an' }, isChosen: true }],
      { 1: 'minh-an', 2: 'minh-an' },
      [null, 2],
    ],
    [
      'two new lines in place of both: one for each, and a third with the first',
      [
        { lines: { 1: 'minh-an' }, isChosen: true },
        { lines: { 2: 'song-hong' }, isChosen: true },
      ],
      { 4: 'an-phat', 5: 'thang-long', 6: 'hai-ha' },
      [1, 2, 1],
    ],
  ])('one cash line for each supplier: %s', (_case, before, after, kept) => {
    expect(keptOf(before, after)).toEqual(kept);
  });

  it.each<[string, after: TPartners, kept: (number | null)[]]>([
    ['both corrected', { 1: 'an-phat', 2: 'thang-long' }, [1, 1]],
    ['one of them corrected', { 1: 'minh-an', 2: 'an-phat' }, [1, 1]],
    [
      'one of them corrected, above a new line',
      { 1: 'minh-an', 2: 'an-phat', 4: 'thang-long' },
      [1, 1, 1],
    ],
  ])('every line of its own keeps it, whatever their partners: %s', (_case, after, kept) => {
    const before = [{ lines: { 1: 'minh-an', 2: 'minh-an' }, isChosen: true }];

    expect(keptOf(before, after)).toEqual(kept);
    // A reversal takes back what its original moved: new money is none of it (QT-78 f).
    expect(keptOf(before, after, true)).toEqual([...kept.slice(0, 2), ...kept.slice(2).fill(null)]);
  });

  it('takes a new line into the group of a reversal only where its own lines move less by now', () => {
    const isReversal = true;
    const [first, second] = paymentsOf({ 1: 'minh-an', 4: 'song-hong' });
    if (first === undefined || second === undefined) throw new Error('No payments');
    const saved = savedOf([{ lines: { 1: 'minh-an' } }]);
    const less = [
      { ...first, amount: 15_000_000 },
      { ...second, amount: 5_000_000 },
    ];

    expect(keptIn(less, saved, { isReversal })).toEqual([1, 1]);
    expect(keptIn([first, second], saved, { isReversal })).toEqual([1, null]);
  });

  it('keeps in a reversal where its original put the money, cut in two by the marks (QT-78 f)', () => {
    const before = [{ lines: { 1: 'minh-an', 2: 'song-hong' } }];
    const after = { 1: 'minh-an', 2: 'hoan-long' };

    expect(keptOf(before, after)).toEqual([null, null]);
    expect(keptOf(before, after, true)).toEqual([1, 1]);
  });

  describe('two cash lines, one for each mark, of a choice made for both', () => {
    const chosen = {
      source: Accountant,
      indicatorId: 'b03-21',
      editedById: 'accountant',
      editedAt: new Date('2027-01-05T03:00:00Z'),
      editReason: 'Mua tài sản cố định',
    };
    const before = paymentsOf({ 1: 'minh-an', 2: 'hoan-long' });
    /** `second`: what is said otherwise of the cash line to the company of the group. */
    const piecesOf = (second: Partial<TCashFlowGroupLine> = {}, origins: string[] = []) => [
      savedCashLine({
        ...chosen,
        sources: [cashFlowSource({ origin: origins[0] ?? null })],
      }),
      savedCashLine({
        ...chosen,
        id: 'cf-2',
        groupNo: 2,
        contraPartnerId: 'hoan-long',
        contraPartner: { internalCompanyId: 'hoan-long' },
        sources: [cashFlowSource({ contraLineNo: 2, origin: origins[1] ?? null })],
        ...second,
      }),
    ];
    const together = paymentsOf({ 1: 'minh-an', 2: 'song-hong' });

    it('are one again once their partners have one mark', () => {
      expect(keptIn(before, piecesOf(), { before })).toEqual([1, 2]);
      expect(keptIn(together, piecesOf(), { before })).toEqual([1, 1]);
      // It goes on as the one that had that mark or, where none had, as the first.
      const within = paymentsOf({ 1: 'mindra', 2: 'hoan-long' });
      expect(keptIn(within, piecesOf(), { before })).toEqual([2, 2]);
      const outside = { contraPartnerId: 'song-hong', contraPartner: { internalCompanyId: null } };
      expect(keptIn(within, piecesOf(outside), { before })).toEqual([1, 1]);
    });

    it('stay two on two lines out of the bank, given it together', () => {
      const elsewhere = piecesOf({
        journalLineId: 'line-9',
        journalLine: { lineNo: 9, pairNo: null, accountId: 'acc-1121', account: { code: '1121' } },
      });
      const parts = [payment(1, 'minh-an'), payment(2, 'song-hong', 9)];
      const lines = [...contraLinesOf(parts), ...CASH];
      const kept = findKeptGroups(
        parts,
        renumberGroups(toCashFlowGroups(elsewhere), lines, lines),
        false,
      );
      expect([...kept.values()].map(({ key }) => key)).toEqual(['line-3:1', 'line-9:2']);
    });

    it('stay two when each is split: the parts of one add up to its money', () => {
      const splits = piecesOf({ contraPartner: { internalCompanyId: null } }).flatMap((line) =>
        [12_000_000, 8_000_000].map((amount, index) => ({
          ...line,
          id: `${line.id}-${index + 1}`,
          partNo: index + 1,
          amount: new Prisma.Decimal(amount),
        })),
      );
      expect(keptIn(together, splits, { before })).toEqual([1, 2]);
    });

    it.each<[string, Partial<TCashFlowGroupLine>]>([
      ['another indicator', { indicatorId: 'b03-34' }],
      ['another reason', { editReason: 'Trả nợ vay' }],
      ['the same one at another time', { editedAt: new Date('2027-01-06T03:00:00Z') }],
    ])('stay two when one of them was given %s', (_case, second) => {
      expect(keptIn(together, piecesOf(second), { before })).toEqual([1, 2]);
    });

    it('are one in a reversal only when one group of its original was cut in two', () => {
      const isReversal = true;
      const [ofOne, ofTwo] = [
        ['3 1, 3 2', '3 1, 3 2'],
        ['3 1', '3 2'],
      ];
      expect(keptIn(together, piecesOf({}, ofOne), { before, isReversal })).toEqual([1, 1]);
      expect(keptIn(together, piecesOf({}, ofTwo), { before, isReversal })).toEqual([1, 2]);
      expect(keptIn(together, piecesOf({}, ofTwo), { before })).toEqual([1, 1]);
    });
  });

  it('goes beside the split of another payment, once both are to one partner', () => {
    const before = paymentsOf({ 1: 'minh-an', 2: 'song-hong' });
    const [, chosen] = savedOf([
      { lines: { 1: 'minh-an' } },
      { lines: { 2: 'song-hong' }, isChosen: true },
    ]);
    if (chosen === undefined) throw new Error('No groups');
    const saved = [...savedSplit([12_000_000, 8_000_000]), chosen];

    expect(keptIn(paymentsOf({ 1: 'an-phat', 2: 'an-phat' }), saved, { before })).toEqual([1, 2]);
  });

  it('stays with its cash line when the suppliers trade places between two of them', () => {
    const [chosen, other] = savedOf([
      { lines: { 1: 'minh-an' }, isChosen: true },
      { lines: { 2: 'song-hong' } },
    ]);
    if (chosen === undefined || other === undefined) throw new Error('No groups');
    const second = {
      ...other,
      groupNo: 1,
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
  const cash = lineOf(3, 'acc-1121');
  const debt = lineOf(1, 'acc-331');
  const other = lineOf(2, 'acc-331');
  /** One group for each line; `origins`: in a reversal, the lines of the original each is of. */
  const groupsOf = (lineNos: readonly number[], origins: readonly string[] = []) =>
    toCashFlowGroups(
      lineNos.map((contraLineNo, index) =>
        savedCashLine({
          id: `cf-${index + 1}`,
          groupNo: index + 1,
          sources: [cashFlowSource({ contraLineNo, origin: origins[index] ?? null })],
        }),
      ),
    );

  it('finds the lines of a group by their numbers of before, at those they have now', () => {
    const now = [
      { ...other, lineNo: 1 },
      { ...cash, lineNo: 2 },
      { ...debt, lineNo: 4, accountId: 'acc-6427' },
    ];
    expect(renumberGroups(groupsOf([1, 2]), [debt, other, cash], now)).toMatchObject([
      { key: 'line-3:1', lineNo: 2, contraLineNos: [4] },
      { key: 'line-3:2', lineNo: 2, contraLineNos: [1] },
    ]);
    expect(renumberGroups(groupsOf([1]), [debt, cash], [cash])).toMatchObject([
      { lineNo: 3, contraLineNos: [] },
    ]);
  });

  it('finds those of a reversal by the numbers they have in it, not in its original', () => {
    // The first line of the original was taken out of the reversal, and the others moved up.
    const lines = [debt, other, cash];
    expect(renumberGroups(groupsOf([1, 2], ['4 2', '4 3']), lines, lines)).toMatchObject([
      { origin: '4 2', contraLineNos: [1] },
      { origin: '4 3', contraLineNos: [2] },
    ]);
  });

  it('finds them where one of the lines before them was taken out since', () => {
    const now = [
      { ...other, lineNo: 1 },
      { ...cash, lineNo: 2 },
    ];
    const groups = groupsOf([1, 2], ['4 2', '4 3']);
    expect(renumberGroups(groups, [debt, other, cash], now)).toMatchObject([
      { origin: '4 2', contraLineNos: [] },
      { origin: '4 3', contraLineNos: [1] },
    ]);
  });

  it('leaves out a group whose line is gone, or on another account', () => {
    expect(renumberGroups(groupsOf([1]), [debt, cash], [debt])).toEqual([]);
    const moved = { ...cash, accountId: 'acc-1111' };
    expect(renumberGroups(groupsOf([1]), [debt, cash], [debt, moved])).toEqual([]);
  });
});
