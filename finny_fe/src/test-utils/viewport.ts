/**
 * jsdom has no `matchMedia`: this one answers `(min-width: …px)` queries as a window `width`
 * pixels wide would. Undo it with `vi.unstubAllGlobals()`.
 */
export const stubViewportWidth = (width: number): void => {
  vi.stubGlobal('matchMedia', (query: string) => {
    const minWidth = /\(min-width:\s*(\d+)px\)/.exec(query)?.[1];
    return {
      matches: minWidth !== undefined && width >= Number(minWidth),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
  });
};
