import { useEffectEvent, useLayoutEffect, useRef } from 'react';

/**
 * Gives the focus back once a request has been answered. The button that sent it is disabled while
 * `isPending`, and a browser takes the focus away from a disabled button: after a refusal nothing
 * would hold it, and the keyboard would start again from the page. A focus the user has moved in
 * the meantime, or that a field with an error has taken, stays where it is. So does the page, which
 * may just have brought the refusal on screen.
 *
 * `findNext`: what takes the focus instead when the button went with what it was about, as the
 * button of a row does with the row. Left out, nothing does.
 */
export const useFocusAfterSend = (
  isPending: boolean,
  findNext?: () => HTMLElement | null,
): void => {
  const sender = useRef<HTMLElement | null>(null);
  const findTarget = useEffectEvent((lost: HTMLElement): HTMLElement | null =>
    lost.isConnected ? lost : (findNext?.() ?? null),
  );

  // A layout effect: it runs before the browser takes the focus off the button just disabled.
  useLayoutEffect(() => {
    if (isPending) {
      const { activeElement } = document;
      sender.current = activeElement instanceof HTMLElement ? activeElement : null;
      return;
    }
    const lost = sender.current;
    sender.current = null;
    if (lost !== null && document.activeElement === document.body) {
      findTarget(lost)?.focus({ preventScroll: true });
    }
  }, [isPending]);
};
