import { act, renderHook } from '@testing-library/react';

import { BREAKPOINT_QUERIES, useMediaQuery } from './use-media-query';

/** A matchMedia that answers `matches` for every query and tells its listeners when it changes. */
const stubMatchMedia = (initial: boolean) => {
  let matches = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    get matches() {
      return matches;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
  return {
    resize: (next: boolean) => {
      matches = next;
      listeners.forEach((listener) => listener());
    },
    listenerCount: () => listeners.size,
  };
};

describe('useMediaQuery', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('follows the viewport as it is resized', () => {
    const viewport = stubMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery(BREAKPOINT_QUERIES.tablet));
    const before = result.current;
    act(() => viewport.resize(true));
    expect([before, result.current]).toEqual([false, true]);
  });

  it('stops listening when unmounted', () => {
    const viewport = stubMatchMedia(true);
    const { unmount } = renderHook(() => useMediaQuery(BREAKPOINT_QUERIES.desktop));
    unmount();
    expect(viewport.listenerCount()).toBe(0);
  });

  it('answers false where there is no matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    const { result } = renderHook(() => useMediaQuery(BREAKPOINT_QUERIES.tablet));
    expect(result.current).toBe(false);
  });
});
