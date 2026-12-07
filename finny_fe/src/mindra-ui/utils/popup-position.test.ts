import { getPopupPosition } from './popup-position';

/** Anchor 100×32 at (200, 300) in a 1000×800 viewport; popup 220×115; gap 4. */
const BASE = {
  anchor: { top: 300, bottom: 332, left: 200, right: 300 },
  popup: { width: 220, height: 115 },
  viewport: { width: 1000, height: 800 },
  gap: 4,
} as const;

describe('getPopupPosition', () => {
  it('opens below, lined up with the start edge, by default', () => {
    expect(getPopupPosition({ ...BASE, side: 'bottom', align: 'start' })).toEqual({
      top: 336,
      left: 200,
      side: 'bottom',
    });
  });

  it('opens above the anchor when asked', () => {
    expect(getPopupPosition({ ...BASE, side: 'top', align: 'start' })).toEqual({
      top: 181,
      left: 200,
      side: 'top',
    });
  });

  it('lines the end edges up for align end', () => {
    expect(getPopupPosition({ ...BASE, side: 'bottom', align: 'end' }).left).toBe(80);
  });

  it('flips above when there is no room below', () => {
    const anchor = { top: 700, bottom: 732, left: 200, right: 300 };
    expect(getPopupPosition({ ...BASE, anchor, side: 'bottom', align: 'start' })).toEqual({
      top: 581,
      left: 200,
      side: 'top',
    });
  });

  it('flips below when there is no room above', () => {
    const anchor = { top: 40, bottom: 72, left: 200, right: 300 };
    expect(getPopupPosition({ ...BASE, anchor, side: 'top', align: 'start' }).side).toBe('bottom');
  });

  it('keeps the side with more room when neither side fits', () => {
    const viewport = { width: 1000, height: 200 };
    const anchor = { top: 60, bottom: 92, left: 200, right: 300 };
    expect(getPopupPosition({ ...BASE, anchor, viewport, side: 'top', align: 'start' }).side).toBe(
      'bottom',
    );
  });

  it('stays inside the right and left edges of the viewport', () => {
    const nearRight = { top: 300, bottom: 332, left: 900, right: 990 };
    const nearLeft = { top: 300, bottom: 332, left: 10, right: 110 };
    expect([
      getPopupPosition({ ...BASE, anchor: nearRight, side: 'bottom', align: 'start' }).left,
      getPopupPosition({ ...BASE, anchor: nearLeft, side: 'bottom', align: 'end' }).left,
    ]).toEqual([780, 0]);
  });
});
