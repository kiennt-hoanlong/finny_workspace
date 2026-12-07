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
  const wantedLeft = align === 'start' ? anchor.left : anchor.right - popup.width;
  const left = Math.max(0, Math.min(wantedLeft, viewport.width - popup.width));
  return { top, left, side: actualSide };
};
