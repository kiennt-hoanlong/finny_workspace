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

/** Closes an open popup on a pointer press outside it and its trigger, or on Escape. */
export const useDismiss = ({ isOpen, refs, onDismiss }: IDismissOptions) => {
  const handlePointerDown = useEffectEvent((event: PointerEvent) => {
    const { target } = event;
    if (!(target instanceof Node)) return;
    if (!refs.some((ref) => ref.current?.contains(target))) onDismiss('outside');
  });
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    // A native <dialog> around the popup closes on Escape unless the key is handled here.
    event.preventDefault();
    onDismiss('escape');
  });

  useEffect(() => {
    if (!isOpen) return undefined;
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);
};
