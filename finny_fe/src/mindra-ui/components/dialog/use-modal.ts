import { useCallback, useEffect, useEffectEvent, useRef } from 'react';

import { isTopModal, showAsModal } from './show-as-modal';

/**
 * Opens the <dialog> it is the ref of as a modal, and calls `onEscape` for each Escape while that
 * modal is on top. The key is taken before the browser makes it a request to close: Chromium lets
 * a page refuse only a few of those in a row, then closes the dialog behind React's back. It
 * listens on `window`, after every listener of the page, so an Escape that a popup in the dialog
 * has handled is left alone.
 */
export const useModal = (isOpen: boolean, onEscape: () => void) => {
  const dialog = useRef<HTMLDialogElement>(null);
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

  return useCallback((node: HTMLDialogElement | null) => {
    dialog.current = node;
    return showAsModal(node);
  }, []);
};
