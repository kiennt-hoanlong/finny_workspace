import { ECashFlowDirection } from '@finny/shared';
import { IMirroredGroup, pairMirrorGroups } from './cash-flow-mirror.rules';

const { In, Out } = ECashFlowDirection;
const SUPPLIERS = '20000000 CLASSIFIED b03-02';
const OTHERS = '20000000 CLASSIFIED b03-07';

/** A payment of the original to a supplier, the first pair of its entry. */
const payment = (key: string, over: Partial<IMirroredGroup> = {}): IMirroredGroup => ({
  key,
  journalLineId: `line-${key}`,
  place: 1,
  cashAccountId: 'acc-1121',
  contraAccountIds: ['acc-331'],
  contraPartnerId: 'p-1',
  direction: Out,
  amount: 20_000_000,
  report: SUPPLIERS,
  origin: `of ${key}`,
  parts: [{ id: `cf-${key}` }],
  ...over,
});

/** The group of the reversal that takes such a payment back. */
const refund = (key: string, over: Partial<IMirroredGroup> = {}): IMirroredGroup =>
  payment(key, { direction: In, ...over });

/** That a group of the reversal went with it, told by the line of the entry alone. */
const onLineOf = ({ journalLineId }: IMirroredGroup) => ({ journalLineId, parts: [] });

/** The pairs by their keys, in the order of the reversal. */
const keysOf = (pairs: Map<IMirroredGroup, IMirroredGroup>, reversal: readonly IMirroredGroup[]) =>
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
  });

  it('tells apart payments alike by the lines they were cut from, wherever the pair is now', () => {
    const paid = [
      payment('1', { place: 1, origin: '2 1' }),
      payment('2', { place: 2, origin: '4 3' }),
    ];
    // The first pair was taken away, the second one is the first.
    const left = refund('b', { place: 1, origin: '4 3' });
    expect(keysOf(pairMirrorGroups([left], paid), [left])).toEqual([['b', '2']]);
    // The lines of its own tell nothing: another pair of the reversal was cut from such ones.
    const moved = refund('c', { place: 1, origin: '4 3', report: OTHERS });
    expect(keysOf(pairMirrorGroups([moved], paid), [moved])).toEqual([['c', '1']]);
  });

  it('gives a group of the original to one of the reversal at most', () => {
    const twice = [refund('a'), refund('b', { place: 2 })];
    expect(keysOf(pairMirrorGroups(twice, [payment('1', { place: 2 })]), twice)).toEqual([
      ['a', undefined],
      ['b', '1'],
    ]);
  });

  it('keeps together those known to go together, while their money is the same', () => {
    const paid = [payment('1', { place: 1 }), payment('2', { place: 2 })];
    // Built again by the mapping, and now the first pair.
    const left = refund('b', { place: 1 });
    const known = new Map([['2', onLineOf(left)]]);

    expect(keysOf(pairMirrorGroups([left], paid), [left])).toEqual([['b', '1']]);
    expect(keysOf(pairMirrorGroups([left], paid, known), [left])).toEqual([['b', '2']]);
    const resized = refund('b', { place: 1, amount: 15_000_000 });
    expect(pairMirrorGroups([resized], paid, known).size).toBe(0);
  });

  it('keeps together those known to, though the partner of another one is on it by now', () => {
    const paid = [payment('1'), payment('2', { place: 2, contraPartnerId: 'p-2' })];
    const corrected = refund('b', { contraPartnerId: 'p-1' });
    const known = new Map([['2', onLineOf(corrected)]]);

    expect(keysOf(pairMirrorGroups([corrected], paid), [corrected])).toEqual([['b', '1']]);
    expect(keysOf(pairMirrorGroups([corrected], paid, known), [corrected])).toEqual([['b', '2']]);
  });

  it('tells apart two groups of one cash line, known together, by their partners', () => {
    const line = { journalLineId: 'line-bank' };
    const paid = [
      payment('1', line),
      payment('2', { ...line, contraPartnerId: 'p-2', report: OTHERS }),
    ];
    const back = [
      refund('b', { ...line, contraPartnerId: 'p-2' }),
      refund('a', { ...line, contraPartnerId: 'p-1' }),
    ];
    const known = new Map(paid.map((group) => [group.key, onLineOf(group)]));

    expect(keysOf(pairMirrorGroups(back, paid, known), back)).toEqual([
      ['b', '2'],
      ['a', '1'],
    ]);
  });

  it('tells them apart by their own cash lines, even with the partner of the other by now', () => {
    const line = { journalLineId: 'line-bank' };
    const paid = [
      payment('1', line),
      payment('2', { ...line, contraPartnerId: 'p-2', report: OTHERS }),
    ];
    const known = new Map([
      ['1', refund('a', line)],
      ['2', refund('b', line)],
    ]);
    // The lines traded places, so the second payment is the first one of the reversal.
    const backAs = (ofSecond: string, ofFirst: string) => [
      refund('b', { ...line, contraPartnerId: ofSecond }),
      refund('a', { ...line, contraPartnerId: ofFirst }),
    ];

    [backAs('p-3', 'p-4'), backAs('p-1', 'p-2')].forEach((back) => {
      expect(keysOf(pairMirrorGroups(back, paid, known), back)).toEqual([
        ['b', '2'],
        ['a', '1'],
      ]);
    });
  });
});
