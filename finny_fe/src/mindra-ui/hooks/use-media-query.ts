import { useCallback, useSyncExternalStore } from 'react';

/**
 * Breakpoints of the Figma "Layout" collection (the tokens in styles/tokens/layout.css switch at
 * the same widths). Each query matches from its size up: Tablet from 768px, Desktop from 1280px.
 */
export const BREAKPOINT_QUERIES = {
  tablet: '(min-width: 768px)',
  desktop: '(min-width: 1280px)',
} as const;

/** Undefined where the environment has no matchMedia (jsdom, old browsers). */
const getMediaQueryList = (query: string): MediaQueryList | undefined =>
  typeof window.matchMedia === 'function' ? window.matchMedia(query) : undefined;

/** Whether the viewport matches `query`, kept current while it is resized. False without matchMedia. */
export const useMediaQuery = (query: string): boolean => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = getMediaQueryList(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => getMediaQueryList(query)?.matches ?? false);
};
