import { useLayoutEffect } from 'react';

import { getPopupLeft, getPopupPosition } from '../utils';

import type { RefObject } from 'react';

import type { TPopupAlign, TPopupSide } from '../utils';

interface IAnchoredPositionOptions {
  isOpen: boolean;
  /** Element the popup opens from. */
  anchorRef: RefObject<HTMLElement | null>;
  /** The popup: `position: fixed`; its top margin is the gap to the anchor. */
  popupRef: RefObject<HTMLElement | null>;
  side: TPopupSide;
  align: TPopupAlign;
}

const placePopup = (
  anchor: HTMLElement,
  popup: HTMLElement,
  side: TPopupSide,
  align: TPopupAlign,
) => {
  const anchorBox = anchor.getBoundingClientRect();
  // Set first: the panel's min-width depends on it, so the measured width is the final one.
  popup.style.setProperty('--popup-anchor-width', `${anchorBox.width}px`);
  const popupBox = popup.getBoundingClientRect();
  const gap = Number.parseFloat(getComputedStyle(popup).marginTop) || 0;
  const position = getPopupPosition({
    anchor: anchorBox,
    popup: popupBox,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    side,
    align,
    gap,
  });
  // The top margin already adds the gap below the computed top.
  popup.style.setProperty('top', `${position.top - gap}px`);
  popup.style.setProperty('left', `${position.left}px`);
  popup.setAttribute('data-side', position.side);
};

/**
 * Lines a popup whose size changed while open (a count that arrives in a menu item) up with its
 * anchor again. Only `left` moves: the popup keeps its side and top, so it never jumps over the
 * anchor under the pointer (a calendar going to a month with one more week).
 */
const realignPopup = (anchor: HTMLElement, popup: HTMLElement, align: TPopupAlign) => {
  const left = getPopupLeft({
    anchor: anchor.getBoundingClientRect(),
    popupWidth: popup.getBoundingClientRect().width,
    viewportWidth: window.innerWidth,
    align,
  });
  popup.style.setProperty('left', `${left}px`);
};

/**
 * Keeps an open `position: fixed` popup next to its anchor, so no scrolling or clipping
 * container (grid, sidebar, dialog body) can cut it. Writes the position straight to the
 * popup's style before paint and again on every scroll and resize and when the anchor changes
 * size (a MultiSelect naming its choices on one more line), and lines it up again along the row
 * when its own size changes; nothing re-renders.
 */
export const useAnchoredPosition = ({
  isOpen,
  anchorRef,
  popupRef,
  side,
  align,
}: IAnchoredPositionOptions) => {
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const popup = popupRef.current;
    if (!isOpen || !anchor || !popup) return undefined;
    const update = () => placePopup(anchor, popup, side, align);
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    // Without a ResizeObserver (jsdom, old browsers) the popup keeps the place it opened at.
    const resizeObserver =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver((entries) => {
            if (entries.some((entry) => entry.target === anchor)) update();
            else realignPopup(anchor, popup, align);
          })
        : undefined;
    resizeObserver?.observe(popup);
    resizeObserver?.observe(anchor);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      resizeObserver?.disconnect();
    };
  }, [isOpen, anchorRef, popupRef, side, align]);
};
