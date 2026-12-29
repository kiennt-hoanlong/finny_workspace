import { useRef, useState } from 'react';

import { useAnchoredPosition } from './use-anchored-position';
import { useDismiss } from './use-dismiss';

import type { RefObject } from 'react';

import type { TPopupAlign, TPopupSide } from '../utils';

interface IPopupOptions<TOpenState> {
  side: TPopupSide;
  align: TPopupAlign;
  /** Element the popup lines up with, the trigger by default. */
  anchorRef?: RefObject<HTMLElement | null>;
  /** Element that gets the focus back on close, the trigger by default (Date Input: the field). */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** Open from the start, remembering this. Left out: closed until `open`. */
  initialOpenState?: TOpenState;
}

/**
 * State shared by the popups opened from a trigger (Menu, Popover): open state, position
 * next to the anchor, closing on Escape (focus back to the trigger) or on a press outside.
 * `TOpenState` is what an open popup remembers, e.g. which menu item gets the focus.
 */
export const usePopup = <TOpenState>({
  side,
  align,
  anchorRef,
  returnFocusRef,
  initialOpenState,
}: IPopupOptions<TOpenState>) => {
  const triggerRef = useRef<HTMLElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [openState, setOpenState] = useState<TOpenState | null>(initialOpenState ?? null);
  const isOpen = openState !== null;

  const close = (shouldFocusTrigger: boolean) => {
    setOpenState(null);
    if (shouldFocusTrigger) (returnFocusRef ?? triggerRef).current?.focus();
  };

  useAnchoredPosition({ isOpen, anchorRef: anchorRef ?? triggerRef, popupRef, side, align });
  useDismiss({
    isOpen,
    refs: [triggerRef, popupRef],
    onDismiss: (reason) => close(reason === 'escape'),
  });

  return { triggerRef, popupRef, openState, isOpen, open: setOpenState, close };
};
