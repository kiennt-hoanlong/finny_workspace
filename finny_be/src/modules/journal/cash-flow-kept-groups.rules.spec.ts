import { ECashFlowDirection, ECashFlowIndicatorSource } from '@finny/shared';
import { cashFlowPart, savedCashLine, savedSplit } from '../../testing/cash-flow-group.fixtures';
import { findKeptGroups } from './cash-flow-kept-groups.rules';
import { TCashFlowGroupLine, toCashFlowGroups } from './cash-flow-line-group';
import { IClassifiedCashFlowPart } from './journal-cash-flow.rules';

const { Accountant } = ECashFlowIndicatorSource;
const CHOSEN = savedCashLine({ source: Accountant, indicatorId: 'b03-07' });

/** The number of the group each part stays in; `null` where the mapping is to group it. */
const keptIn = (
  parts: readonly IClassifiedCashFlowPart[],
  saved: readonly TCashFlowGroupLine[],
  isReversal = false,
): (number | null)[] => {
  const kept = findKeptGroups(parts, toCashFlowGroups(saved), isReversal);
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
    expect(keptIn([cashFlowPart()], [both])).toEqual([null]);
    expect(keptIn([cashFlowPart(), cashFlowPart({ ...expense, contraLineNo: 2 })], [both])).toEqual(
      [1, 1],
    );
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
    expect(keptIn(changes.map(cashFlowPart), savedSplit([12_000_000, 8_000_000]))).toEqual(kept);
  });

  it('goes by the partner first: a choice for one does not reach the payment of another', () => {
    const toMinhAn = cashFlowPart();
    const toSongHong = cashFlowPart({ contraLineNo: 2, contraPartnerId: 'song-hong' });
    const toAnPhat = cashFlowPart({ contraPartnerId: 'an-phat' });
    const chosenForSongHong = {
      ...CHOSEN,
      id: 'cf-2',
      groupNo: 2,
      contraPartnerId: 'song-hong',
    };

    // A second supplier on the line.
    expect(keptIn([toMinhAn, toSongHong], [CHOSEN])).toEqual([1, null]);
    // Minh An becomes An Phát: the group left to it is the one the mapping made for Minh An.
    expect(keptIn([toAnPhat, toSongHong], [savedCashLine(), chosenForSongHong])).toEqual([null, 2]);
    expect(keptIn([toAnPhat, toSongHong], [CHOSEN, chosenForSongHong])).toEqual([1, 2]);
  });

  it('keeps every group of a reversal while its money is the same, chosen or not (QT-78 f)', () => {
    expect(keptIn([cashFlowPart()], [savedCashLine()])).toEqual([null]);
    expect(keptIn([cashFlowPart()], [savedCashLine()], true)).toEqual([1]);
    expect(keptIn([cashFlowPart({ amount: 15_000_000 })], [savedCashLine()], true)).toEqual([null]);
  });
});
