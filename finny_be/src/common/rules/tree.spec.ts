import { collectAncestors, collectSubtree, isAtOrBelow, orderDepthFirst } from './tree';

// HL ← MDR ← A ← B, and HL ← C.
const PARENTS = new Map<string, string | null>([
  ['HL', null],
  ['MDR', 'HL'],
  ['A', 'MDR'],
  ['B', 'A'],
  ['C', 'HL'],
]);

describe('tree', () => {
  it('tells whether a node is a given one or below it', () => {
    expect(isAtOrBelow('B', 'MDR', PARENTS)).toBe(true);
    expect(isAtOrBelow('MDR', 'MDR', PARENTS)).toBe(true);
    expect(isAtOrBelow('C', 'MDR', PARENTS)).toBe(false);
    expect(isAtOrBelow('HL', 'MDR', PARENTS)).toBe(false);
    expect(isAtOrBelow('unknown', 'MDR', PARENTS)).toBe(false);
  });

  it('stops on a cycle already in the data instead of looping', () => {
    const looped = new Map<string, string | null>([
      ['X', 'Y'],
      ['Y', 'X'],
    ]);

    expect(isAtOrBelow('X', 'Z', looped)).toBe(false);
    expect(collectAncestors('X', looped)).toEqual(['Y']);
  });

  it('collects what is above a node, its parent first', () => {
    expect(collectAncestors('B', PARENTS)).toEqual(['A', 'MDR', 'HL']);
    expect(collectAncestors('HL', PARENTS)).toEqual([]);
    expect(collectAncestors('unknown', PARENTS)).toEqual([]);
  });

  it('collects a node and everything below it', () => {
    expect([...collectSubtree('MDR', PARENTS)].sort()).toEqual(['A', 'B', 'MDR']);
    expect([...collectSubtree('C', PARENTS)]).toEqual(['C']);
  });

  it('lists nodes depth first, siblings in the order given, with their depth', () => {
    const nodes = [
      { id: 'C', parentId: 'HL' },
      { id: 'HL', parentId: null },
      { id: 'MDR', parentId: 'HL' },
      { id: 'A', parentId: 'MDR' },
    ];

    expect(orderDepthFirst(nodes).map(({ node, depth }) => [node.id, depth])).toEqual([
      ['HL', 0],
      ['C', 1],
      ['MDR', 1],
      ['A', 2],
    ]);
  });
});
