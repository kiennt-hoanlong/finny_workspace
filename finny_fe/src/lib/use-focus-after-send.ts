import { useLayoutEffect, useRef } from 'react';

/**
 * Gives the focus back once a request has been answered. The button that sent it is disabled while
 * `isPending`, and a browser takes the focus away from a disabled button: after a refusal nothing
 * would hold it, and the keyboard would start again from the page. A focus the user has moved in
 * the meantime, or that a field with an error has taken, stays where it is. So does the page, which
 * may just have brought the refusal on screen.
 *
 * A button that goes with its row, once the list is read again, takes the focus along: whoever draws
 * the list gives it to the next one.
 */
export const useFocusAfterSend = (isPending: boolean): void => {
  const sender = useRef<HTMLElement | null>(null);
  /** The button the browser took the focus off as it was disabled, until something else has it. */
  const dropped = useRef<HTMLElement | null>(null);

  // Chrome takes the focus off as React disables the button, before any effect can see who had it.
  useLayoutEffect(() => {
    const handleFocusOut = ({ target }: FocusEvent): void => {
      const isDropped = target instanceof HTMLElement && target.matches(':disabled');
      dropped.current = isDropped ? target : null;
    };
    document.addEventListener('focusout', handleFocusOut);
    return () => document.removeEventListener('focusout', handleFocusOut);
  }, []);

  // A layout effect: it runs before the other browsers take the focus off the button.
  useLayoutEffect(() => {
    if (isPending) {
      const { activeElement, body } = document;
      const holder = activeElement === body ? dropped.current : activeElement;
      sender.current = holder instanceof HTMLElement ? holder : null;
      return;
    }
    const lost = sender.current;
    sender.current = null;
    if (lost?.isConnected && document.activeElement === document.body) {
      lost.focus({ preventScroll: true });
    }
  }, [isPending]);
};
