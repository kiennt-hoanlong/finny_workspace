import { useCallback, useEffect, useEffectEvent, useRef } from 'react';

import { giveFocusBack, isTopModal, showAsModal } from './show-as-modal';

/**
 * Opens the <dialog> it is the ref of as a modal, and calls `onEscape` for each Escape while that
 * modal is on top. The key is taken before the browser makes it a request to close: Chromium lets
 * a page refuse only a few of those in a row, then closes the dialog behind React's back. It
 * listens on `window`, after every listener of the page, so an Escape that a popup in the dialog
 * has handled is left alone.
 *
 * The browser gives the focus back as the modal closes. A save may sort the list behind it anew at
 * the same time: a row that moves loses the focus its button was just given, so the button is given
 * it once more in an effect, after React has moved the rows. Any sooner, while React still changes
 * the page, the box that loses the focus would have it answer in the middle of that.
 */
export const useModal = (isOpen: boolean, onEscape: () => void) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const handleEscape = useEffectEvent(onEscape);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
      if (!isTopModal(dialog.current)) return;
      event.preventDefault();
      handleEscape();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const returnTo = opener.current;
    return () => giveFocusBack(returnTo);
  }, [isOpen]);

  return useCallback((node: HTMLDialogElement | null) => {
    dialog.current = node;
    opener.current = document.activeElement;
    return showAsModal(node);
  }, []);
};
