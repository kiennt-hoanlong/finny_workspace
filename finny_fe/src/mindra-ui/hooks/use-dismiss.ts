import { useEffect, useEffectEvent } from 'react';

import type { RefObject } from 'react';

/** Why an open popup is being closed. */
export type TDismissReason = 'outside' | 'escape';

interface IDismissOptions {
  isOpen: boolean;
  /** Presses inside these elements (trigger, popup) do not dismiss. */
  refs: RefObject<HTMLElement | null>[];
  onDismiss: (reason: TDismissReason) => void;
}

/**
 * The open popups, in the order they opened. A popup inside another one (a Date Input calendar
 * in a Popover) opens after it, so the last one is the innermost and only it handles Escape; the
 * next Escape closes the one under it. Stopping the event would not do: every popup listens on
 * the document, where listeners run in the order they were added, the outer popup first.
 */
const openPopups: symbol[] = [];

/**
 * Closes an open popup on a pointer press outside it and its trigger, or on Escape while it is
 * the popup opened last. An Escape that a control inside has taken for itself, as a Lookup does to
 * close its list, leaves the popup open.
 */
export const useDismiss = ({ isOpen, refs, onDismiss }: IDismissOptions) => {
  const handlePointerDown = useEffectEvent((event: PointerEvent) => {
    const { target } = event;
    if (!(target instanceof Node)) return;
    if (!refs.some((ref) => ref.current?.contains(target))) onDismiss('outside');
  });
  const handleEscape = useEffectEvent((event: KeyboardEvent) => {
    // A native <dialog> around the popup closes on Escape unless the key is handled here.
    event.preventDefault();
    onDismiss('escape');
  });

  useEffect(() => {
    if (!isOpen) return undefined;
    const popup = Symbol('popup');
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (openPopups.at(-1) === popup) handleEscape(event);
    };
    openPopups.push(popup);
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      // This popup may close under another one (a press inside the second Date Input calendar
      // of a panel closes the first one): removing the top one would leave Escape to nobody.
      openPopups.splice(openPopups.indexOf(popup), 1);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);
};
