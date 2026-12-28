import { act } from '@testing-library/react';

const UNDO_MS = 25;
const FRAME_MS = 5;
const FRAMES = 20;

const passFrame = async (): Promise<void> =>
  act(
    async () =>
      new Promise((resolve) => {
        setTimeout(resolve, FRAME_MS);
      }),
  );

/**
 * Long enough for the moves of the history to run. In small steps, each rendered as a browser
 * does: what the page shows between a move and its undoing counts.
 */
export const settleHistory = async (): Promise<void> =>
  Array.from({ length: FRAMES }).reduce<Promise<void>>(
    async (before) => before.then(passFrame),
    Promise.resolve(),
  );

/**
 * A move the app asks for takes a browser a while, in which the page renders at the address it is
 * about to leave; jsdom makes it at once. Undo it with `vi.restoreAllMocks()`.
 */
export const slowHistory = (): void => {
  const go = window.history.go.bind(window.history);
  vi.spyOn(window.history, 'go').mockImplementation((delta) => {
    setTimeout(() => go(delta), UNDO_MS);
  });
};

/** Back (`-1`) or Forward (`1`) of the browser. */
export const pressHistory = async (delta: -1 | 1): Promise<void> => {
  if (delta < 0) window.history.back();
  else window.history.forward();
  await settleHistory();
};

/**
 * What Chromium does with a second Back pressed before React Router has undone the first: that
 * Back comes first. jsdom drops the undoing instead, so the order is made here.
 */
export const pressBackTwiceFast = async (): Promise<void> => {
  const { go } = window.history;
  vi.spyOn(window.history, 'go').mockImplementationOnce((delta) => {
    window.addEventListener('popstate', () => go.call(window.history, delta), { once: true });
    window.history.back();
  });
  window.history.back();
  await settleHistory();
};
