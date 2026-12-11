import { act, renderHook } from '@testing-library/react';

import { useDebouncedValue } from './use-debounced-value';

const DELAY_MS = 300;

/** The hook on `value`, with every value it gave, in order. */
const renderDebounced = (value: string) => {
  const given: string[] = [];
  const hook = renderHook(
    (props: { value: string }) => {
      const debounced = useDebouncedValue(props.value, DELAY_MS);
      given.push(debounced);
      return debounced;
    },
    { initialProps: { value } },
  );
  return { ...hook, given };
};

const wait = (ms: number): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe('useDebouncedValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives the first value at once', () => {
    const { result } = renderDebounced('minh');

    expect(result.current).toBe('minh');
  });

  it('follows a change once it has held still for the delay', () => {
    const { result, rerender } = renderDebounced('');

    rerender({ value: 'minh' });
    wait(DELAY_MS - 1);
    expect(result.current).toBe('');
    wait(1);
    expect(result.current).toBe('minh');
  });

  it('waits for the last of quick changes, and never gives the ones between', () => {
    const { result, rerender, given } = renderDebounced('');

    rerender({ value: 'm' });
    wait(DELAY_MS - 100);
    rerender({ value: 'mi' });
    wait(DELAY_MS - 100);
    // Longer than the delay since "m", not since "mi".
    expect(result.current).toBe('');
    wait(100);

    expect(result.current).toBe('mi');
    expect(new Set(given)).toEqual(new Set(['', 'mi']));
  });
});
