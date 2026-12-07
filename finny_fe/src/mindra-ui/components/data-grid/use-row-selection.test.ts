import { act, renderHook } from '@testing-library/react';

import { useRowSelection } from './use-row-selection';

describe('useRowSelection', () => {
  it('reports none, some and all as rows get selected', () => {
    const { result } = renderHook(() => useRowSelection(['a', 'b']));
    const states = [result.current.allState];
    act(() => result.current.toggle('a'));
    states.push(result.current.allState);
    act(() => result.current.toggle('b'));
    states.push(result.current.allState);
    expect(states).toEqual(['none', 'some', 'all']);
  });

  it('selects every row, then none, with toggleAll', () => {
    const { result } = renderHook(() => useRowSelection(['a', 'b']));
    act(() => result.current.toggle('a'));
    act(() => result.current.toggleAll());
    const afterFirst = result.current.selectedIds;
    act(() => result.current.toggleAll());
    expect([afterFirst, result.current.selectedIds]).toEqual([['a', 'b'], []]);
  });
});
