import { ECashFlowDirection } from '@finny/shared';
import { IMirroredGroup, pairMirrorGroups } from './cash-flow-mirror.rules';

const { In, Out } = ECashFlowDirection;
const SUPPLIERS = '20000000 CLASSIFIED b03-02';
const OTHERS = '20000000 CLASSIFIED b03-07';

/** A group by a name of its own. */
interface INamedGroup extends IMirroredGroup {
  key: string;
}

/** A payment of the original to a supplier, the first pair of its entry. */
const payment = (key: string, over: Partial<IMirroredGroup> = {}): INamedGroup => ({
  key,
  place: 1,
  cashAccountId: 'acc-1121',
  contraAccountIds: ['acc-331'],
  contraPartnerId: 'p-1',
  isInternal: false,
  direction: Out,
  amount: 20_000_000,
  report: SUPPLIERS,
  origin: `of ${key}`,
  ...over,
});

/** The group of the reversal that takes such a payment back, of its own money unless said. */
const refund = (key: string, over: Partial<IMirroredGroup> = {}): INamedGroup =>
  payment(key, { direction: In, origin: '', ...over });

/** The pairs by their keys, in the order of the reversal. */
const keysOf = (pairs: Map<INamedGroup, INamedGroup>, reversal: readonly INamedGroup[]) =>
  reversal.map((group) => [group.key, pairs.get(group)?.key]);

describe('pairMirrorGroups (M-18)', () => {
  it('tells a group by its money, whatever its place and what it reports', () => {
    const fee = refund('fee', { contraAccountIds: ['acc-6427'], amount: 22_000 });
    const back = refund('back', { place: 2, report: OTHERS });
    const paid = payment('paid');

    const pairs = pairMirrorGroups([fee, back], [paid]);

    expect(keysOf(pairs, [fee, back])).toEqual([
      ['fee', undefined],
      ['back', 'paid'],
    ]);
  });

  it.each<[string, Partial<IMirroredGroup>]>([
    ['another amount', { amount: 19_000_000 }],
    ['another cash account', { cashAccountId: 'acc-1111' }],
    ['another contra account', { contraAccountIds: ['acc-141'] }],
    ['one contra account more', { contraAccountIds: ['acc-331', 'acc-6427'] }],
    ['the same way', { direction: Out }],
  ])('leaves out a group amended to move %s', (_case, change) => {
    expect(pairMirrorGroups([refund('back', change)], [payment('paid')]).size).toBe(0);
  });

  it('pairs a group with the one it turned around, though its partner was corrected', () => {
    const [back, paid] = [refund('back', { contraPartnerId: 'p-2' }), payment('paid')];
    expect(keysOf(pairMirrorGroups([back], [paid]), [back])).toEqual([['back', 'paid']]);
  });

  it('pairs first those with one partner, of groups that move the same', () => {
    const paid = [payment('1'), payment('2', { place: 2, contraPartnerId: 'p-2', report: OTHERS })];
    // Built again by the mapping, and now the first pair: only its partner tells it.
    const left = refund('b', { contraPartnerId: 'p-2' });
    expect(keysOf(pairMirrorGroups([left], paid), [left])).toEqual([['b', '2']]);
    const corrected = refund('a', { place: 2, contraPartnerId: 'p-3' });
    expect(keysOf(pairMirrorGroups([corrected, left], paid), [corrected, left])).toEqual([
      ['a', '1'],
      ['b', '2'],
    ]);
  });

  it('pairs groups that move the same by what they report, then by their place, then in order', () => {
    const paid = [
      payment('1', { place: 1 }),
      payment('2', { place: 2 }),
      payment('3', { place: 3, report: OTHERS }),
    ];
    // The first pair was amended away and the others numbered again.
    const renumbered = [refund('b', { place: 1, report: OTHERS }), refund('a', { place: 2 })];
    expect(keysOf(pairMirrorGroups(renumbered, paid), renumbered)).toEqual([
      ['b', '3'],
      ['a', '2'],
    ]);
    const elsewhere = [refund('x', { place: 8 }), refund('y', { place: 9 })];
    expect(keysOf(pairMirrorGroups(elsewhere, paid), elsewhere)).toEqual([
      ['x', '1'],
      ['y', '2'],
    ]);
    const unlike = refund('z', { place: 2, report: OTHERS });
    expect(keysOf(pairMirrorGroups([unlike], paid.slice(0, 2)), [unlike])).toEqual([['z', '2']]);
  });

  it('pairs a group with one of the same money, though it has the other mark by now', () => {
    const back = refund('b', { contraPartnerId: 'p-9', isInternal: true });
    expect(keysOf(pairMirrorGroups([back], [payment('1')]), [back])).toEqual([['b', '1']]);
  });

  it('pairs groups that move the same by their mark, before what they report', () => {
    const mark = { isInternal: true, contraPartnerId: 'p-9' };
    const paid = [payment('1', { report: OTHERS }), payment('2', { ...mark, place: 2 })];
    const back = refund('b', { ...mark, contraPartnerId: 'p-8', report: OTHERS });
    expect(keysOf(pairMirrorGroups([back], paid), [back])).toEqual([['b', '2']]);
  });

  it('tells apart payments alike by the lines they were cut from, wherever the pair is now', () => {
    const paid = [
      payment('1', { place: 1, origin: '2 1' }),
      payment('2', { place: 2, origin: '4 3' }),
    ];
    // The first pair was taken away, the second one is the first.
    const left = refund('b', { place: 1, origin: '4 3' });
    expect(keysOf(pairMirrorGroups([left], paid), [left])).toEqual([['b', '2']]);
    // The original was put under another line of B03 since.
    const moved = refund('c', { place: 1, origin: '4 3', report: OTHERS });
    expect(keysOf(pairMirrorGroups([moved], paid), [moved])).toEqual([['c', '2']]);
  });

  it('gives a group of the original to one of the reversal at most', () => {
    const twice = [refund('a'), refund('b', { place: 2 })];
    expect(keysOf(pairMirrorGroups(twice, [payment('1', { place: 2 })]), twice)).toEqual([
      ['a', undefined],
      ['b', '1'],
    ]);
  });

  it('keeps together those cut from the same lines, while their money is the same', () => {
    const paid = [payment('1', { place: 1 }), payment('2', { place: 2 })];
    // Built again by the mapping, and now the first pair.
    const left = refund('b', { place: 1 });
    const ofSecond = { ...left, origin: 'of 2' };

    expect(keysOf(pairMirrorGroups([left], paid), [left])).toEqual([['b', '1']]);
    expect(keysOf(pairMirrorGroups([ofSecond], paid), [ofSecond])).toEqual([['b', '2']]);
    expect(pairMirrorGroups([{ ...ofSecond, amount: 15_000_000 }], paid).size).toBe(0);
  });

  it('keeps them together, though the partner of another one is on it by now', () => {
    const paid = [payment('1'), payment('2', { place: 2, contraPartnerId: 'p-2' })];
    const corrected = refund('b', { contraPartnerId: 'p-1' });
    const ofSecond = { ...corrected, origin: 'of 2' };

    expect(keysOf(pairMirrorGroups([corrected], paid), [corrected])).toEqual([['b', '1']]);
    expect(keysOf(pairMirrorGroups([ofSecond], paid), [ofSecond])).toEqual([['b', '2']]);
  });

  it('tells apart two groups alike, though the lines and the partners traded places', () => {
    const paid = [payment('1'), payment('2', { contraPartnerId: 'p-2', report: OTHERS })];
    const backAs = (ofSecond: string, ofFirst: string) => [
      refund('b', { contraPartnerId: ofSecond, origin: 'of 2' }),
      refund('a', { contraPartnerId: ofFirst, origin: 'of 1' }),
    ];

    [backAs('p-2', 'p-1'), backAs('p-3', 'p-4'), backAs('p-1', 'p-2')].forEach((back) => {
      expect(keysOf(pairMirrorGroups(back, paid), back)).toEqual([
        ['b', '2'],
        ['a', '1'],
      ]);
    });
  });

  it('pairs money of one group with another one it is the money of by now', () => {
    const paid = [payment('1'), payment('2', { amount: 30_000_000, report: OTHERS })];
    // The amounts of the two lines were traded: both together still undo what the original reported.
    const back = [
      refund('a', { origin: 'of 1', amount: 30_000_000 }),
      refund('b', { origin: 'of 2', report: OTHERS }),
    ];
    expect(keysOf(pairMirrorGroups(back, paid), back)).toEqual([
      ['a', '2'],
      ['b', '1'],
    ]);
  });

  it('leaves alone other money, where a payment is there in two cash lines, one for each mark', () => {
    const paid = [payment('1', { amount: 40_000_000 })];
    const pieces = [
      refund('a', { origin: 'of 1' }),
      refund('b', { origin: 'of 1', contraPartnerId: 'p-9', isInternal: true }),
    ];
    const other = refund('c', { amount: 40_000_000 });

    expect(pairMirrorGroups([...pieces, other], paid).size).toBe(0);
    expect(keysOf(pairMirrorGroups(pieces.slice(1).concat(other), paid), [other])).toEqual([
      ['c', '1'],
    ]);
  });
});
