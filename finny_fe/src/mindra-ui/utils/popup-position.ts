/** Side of the anchor a popup opens on. */
export type TPopupSide = 'bottom' | 'top';
/** Edge of the anchor the popup lines up with: `start` = left edges, `end` = right edges. */
export type TPopupAlign = 'start' | 'end';

interface IPopupPositionInput {
  /** Viewport box of the element the popup opens from. */
  anchor: { top: number; bottom: number; left: number; right: number };
  popup: { width: number; height: number };
  viewport: { width: number; height: number };
  side: TPopupSide;
  align: TPopupAlign;
  /** Space between the anchor and the popup. */
  gap: number;
}

interface IPopupLeftInput {
  /** Viewport box of the element the popup opens from. */
  anchor: { left: number; right: number };
  popupWidth: number;
  viewportWidth: number;
  align: TPopupAlign;
}

/** Viewport left of a popup lined up with its anchor by `align`, never past an edge of the viewport. */
export const getPopupLeft = ({ anchor, popupWidth, viewportWidth, align }: IPopupLeftInput) => {
  const wantedLeft = align === 'start' ? anchor.left : anchor.right - popupWidth;
  return Math.max(0, Math.min(wantedLeft, viewportWidth - popupWidth));
};

/**
 * Viewport coordinates of a `position: fixed` popup. It opens on `side` when it fits there,
 * flips to the other side when only that one fits, else keeps the side with more room; it
 * never crosses the left or right edge of the viewport.
 */
export const getPopupPosition = ({
  anchor,
  popup,
  viewport,
  side,
  align,
  gap,
}: IPopupPositionInput) => {
  const room = { bottom: viewport.height - anchor.bottom - gap, top: anchor.top - gap };
  const other: TPopupSide = side === 'bottom' ? 'top' : 'bottom';
  const fits = (candidate: TPopupSide) => room[candidate] >= popup.height;
  let actualSide = side;
  if (!fits(side)) actualSide = fits(other) || room[other] > room[side] ? other : side;

  const top = actualSide === 'bottom' ? anchor.bottom + gap : anchor.top - gap - popup.height;
  const left = getPopupLeft({
    anchor,
    popupWidth: popup.width,
    viewportWidth: viewport.width,
    align,
  });
  return { top, left, side: actualSide };
};
