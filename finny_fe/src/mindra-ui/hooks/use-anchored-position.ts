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

/** Puts the popup next to its anchor, and returns the box of the anchor it was placed by. */
const placePopup = (
  anchor: HTMLElement,
  popup: HTMLElement,
  side: TPopupSide,
  align: TPopupAlign,
): DOMRect => {
  const anchorBox = anchor.getBoundingClientRect();
  // Set first: the panel's min-width depends on it, so the measured width is the final one.
  popup.style.setProperty('--popup-anchor-width', `${anchorBox.width}px`);
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const gap = Number.parseFloat(getComputedStyle(popup).marginTop) || 0;
  const findPosition = () =>
    getPopupPosition({
      anchor: anchorBox,
      popup: popup.getBoundingClientRect(),
      viewport,
      side,
      align,
      gap,
    });
  // The room on the side it opens: a panel that may outgrow it caps its height with this, and
  // scrolls. Such a panel is then lower than it was at first, so its place is found again.
  const room =
    findPosition().side === 'bottom' ? viewport.height - anchorBox.bottom : anchorBox.top;
  popup.style.setProperty('--popup-available-height', `${Math.max(room - gap, 0)}px`);
  const position = findPosition();
  // The top margin already adds the gap below the computed top.
  popup.style.setProperty('top', `${position.top - gap}px`);
  popup.style.setProperty('left', `${position.left}px`);
  popup.setAttribute('data-side', position.side);
  return anchorBox;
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

/** What holds `element`: each grows with what is in it, so with what pushes `element` along. */
const ancestorsOf = (element: Element): Element[] => {
  const parent = element.parentElement;
  return parent ? [parent, ...ancestorsOf(parent)] : [];
};

const isSameBox = (a: DOMRect, b: DOMRect): boolean =>
  a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;

/**
 * Keeps an open `position: fixed` popup next to its anchor, so no scrolling or clipping
 * container (grid, sidebar, dialog body) can cut it. Writes the position straight to the
 * popup's style before paint, and again on every scroll and resize, when the anchor changes
 * size (a MultiSelect naming its choices on one more line) and when something above pushes it
 * down (a callout that a choice of the MultiSelect brings). Lines the popup up again along the
 * row when its own size changes; nothing re-renders.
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
    const place = () => placePopup(anchor, popup, side, align);
    let placedBy = place();
    const update = () => {
      placedBy = place();
    };
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    // Without a ResizeObserver (jsdom, old browsers) the popup keeps the place it opened at.
    const resizeObserver =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            const isInPlace = isSameBox(placedBy, anchor.getBoundingClientRect());
            if (isInPlace) realignPopup(anchor, popup, align);
            else update();
          })
        : undefined;
    [popup, anchor, ...ancestorsOf(anchor)].forEach((element) => resizeObserver?.observe(element));
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      resizeObserver?.disconnect();
    };
  }, [isOpen, anchorRef, popupRef, side, align]);
};
