/** React's note to the test, not a fault of the page: nuqs writes the address on a timer of its own. */
const isActNote = ([message]: unknown[]): boolean =>
  typeof message === 'string' && message.includes('was not wrapped in act(');

/**
 * Fails a test of the file that leaves an error in the console: React and React Router report there
 * what they caught while rendering, and the page may look right all the same. Call it at the top
 * of the file.
 */
export const refuseConsoleErrors = (): void => {
  let calls: unknown[][] = [];

  beforeEach(() => {
    calls = [];
    const report = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      if (!isActNote(args)) calls.push(args);
    });
    return () => {
      report.mockRestore();
      expect(calls).toEqual([]);
    };
  });
};
