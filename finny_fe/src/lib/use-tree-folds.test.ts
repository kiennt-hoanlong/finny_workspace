import { act, renderHook } from '@testing-library/react';

import { getTreeAncestorIds, useTreeFolds } from './use-tree-folds';

import type { ITreeRow } from './use-tree-folds';

const row = (id: string, depth: number): ITreeRow => ({ id, depth });

// 635 > (6351), 641 > (6417 > (64171)), 642
const ROWS = [
  row('635', 0),
  row('6351', 1),
  row('641', 0),
  row('6417', 1),
  row('64171', 2),
  row('642', 0),
];

const renderFolds = (rows: ITreeRow[] = ROWS, closed: string[] = []) => {
  const hook = renderHook((props: { rows: ITreeRow[] }) => useTreeFolds(props.rows), {
    initialProps: { rows },
  });
  closed.forEach((id) => act(() => hook.result.current.toggle(id)));
  return {
    closed: () => [...hook.result.current.closedIds].sort(),
    toggle: (id: string) => act(() => hook.result.current.toggle(id)),
    reveal: (id: string | null) => act(() => hook.result.current.reveal(id)),
    show: (next: ITreeRow[]) => hook.rerender({ rows: next }),
  };
};

describe('getTreeAncestorIds', () => {
  it.each([
    ['64171', ['6417', '641']],
    ['641', []],
    ['gone', []],
  ])('the branches that hold %s: %j', (id, expected) => {
    expect(getTreeAncestorIds(ROWS, id)).toEqual(expected);
  });
});

describe('useTreeFolds', () => {
  it('closes and opens a branch by hand', () => {
    const folds = renderFolds();

    folds.toggle('641');
    expect(folds.closed()).toEqual(['641']);
    folds.toggle('641');
    expect(folds.closed()).toEqual([]);
  });

  it('opens every branch that holds the revealed row, and no other', () => {
    const folds = renderFolds(ROWS, ['635', '641', '6417']);

    folds.reveal('64171');

    expect(folds.closed()).toEqual(['635']);
  });

  it('opens them when the row comes with a later read', () => {
    const folds = renderFolds(ROWS, ['641', '6417']);

    folds.reveal('64172');
    expect(folds.closed()).toEqual(['641', '6417']);
    folds.show([...ROWS.slice(0, 5), row('64172', 2), row('642', 0)]);

    expect(folds.closed()).toEqual([]);
  });

  it('leaves a branch closed by hand after that closed', () => {
    const folds = renderFolds(ROWS, ['641', '6417']);
    folds.reveal('64171');

    folds.toggle('6417');
    expect(folds.closed()).toEqual(['6417']);
    folds.show([...ROWS]);

    expect(folds.closed()).toEqual(['6417']);
  });

  it('keeps what one save opened open after the next', () => {
    const folds = renderFolds(ROWS, ['635', '641']);

    folds.reveal('64171');
    folds.reveal('6351');

    expect(folds.closed()).toEqual([]);
  });

  // 641 with a sibling of 6417 that a search finds, without the row just saved.
  const FILTERED = [row('641', 0), row('6418', 1), row('642', 0)];

  it('keeps the branches open when the revealed row leaves the tree', () => {
    const folds = renderFolds(ROWS, ['635', '641', '6417']);
    folds.reveal('64171');

    folds.show(FILTERED);
    expect(folds.closed()).toEqual(['635']);
    folds.show(ROWS);
    expect(folds.closed()).toEqual(['635']);
  });

  it('keeps them open after another save or a fold made while the row is away', () => {
    const folds = renderFolds(ROWS, ['641', '6417']);
    folds.reveal('64171');
    folds.show(FILTERED);

    folds.reveal('642');
    folds.toggle('642');
    folds.show(ROWS);

    expect(folds.closed()).toEqual(['642']);
  });

  it('keeps the parent open once the revealed row is deleted', () => {
    const folds = renderFolds(ROWS, ['6417']);
    folds.reveal('64171');

    folds.show(ROWS.filter(({ id }) => id !== '64171'));

    expect(folds.closed()).toEqual([]);
  });

  it('opens the new branch of a row whose move comes with a later read', () => {
    const folds = renderFolds(ROWS, ['635']);

    folds.reveal('64171');
    folds.show([row('635', 0), row('64171', 1), row('6351', 1), row('641', 0), row('6417', 1)]);

    expect(folds.closed()).toEqual([]);
  });

  it('opens every branch when what is searched for changes, and only then', () => {
    const { result, rerender } = renderHook(
      ({ filterKey }: { filterKey: string }) => useTreeFolds(ROWS, filterKey),
      { initialProps: { filterKey: '' } },
    );
    act(() => result.current.toggle('641'));
    rerender({ filterKey: '' });
    expect([...result.current.closedIds]).toEqual(['641']);

    rerender({ filterKey: '6417' });
    expect([...result.current.closedIds]).toEqual([]);
    act(() => result.current.toggle('641'));
    expect([...result.current.closedIds]).toEqual(['641']);
  });
});
