import { act, renderHook } from '@testing-library/react';

import { useControllableState } from './use-controllable-state';

describe('useControllableState', () => {
  it('keeps its own state when uncontrolled', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllableState({ defaultValue: 'a', onChange }));
    act(() => result.current[1]('b'));
    expect([result.current[0], onChange.mock.calls]).toEqual(['b', [['b']]]);
  });

  it('follows the value prop when controlled', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useControllableState({ value: 'a', defaultValue: 'x', onChange }),
    );
    act(() => result.current[1]('b'));
    expect([result.current[0], onChange.mock.calls]).toEqual(['a', [['b']]]);
  });
});
