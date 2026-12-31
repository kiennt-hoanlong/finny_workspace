/** How the browser says the page was loaded; undone by `vi.restoreAllMocks`. */
export const stubNavigationType = (type: NavigationTimingType): void => {
  const entry = {
    name: '',
    entryType: 'navigation',
    startTime: 0,
    duration: 0,
    type,
    toJSON: () => ({}),
  };
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([entry]);
};
