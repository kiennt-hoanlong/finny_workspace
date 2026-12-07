import { useRef } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';

import { useAnchoredPosition } from './use-anchored-position';

import type { TPopupAlign, TPopupSide } from '../utils';

interface IHarnessProps {
  isOpen: boolean;
  side?: TPopupSide;
  align?: TPopupAlign;
}

const Harness = ({ isOpen, side = 'bottom', align = 'start' }: IHarnessProps) => {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  useAnchoredPosition({ isOpen, anchorRef, popupRef, side, align });
  return (
    <div data-testid="scroller">
      <button ref={anchorRef} type="button">
        Mở
      </button>
      {isOpen ? <div ref={popupRef} data-testid="popup" style={{ marginTop: '4px' }} /> : null}
    </div>
  );
};

/** jsdom has no layout: give the anchor and the popup boxes (popup 220×115). */
const setAnchorBox = (top: number, left: number) => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBox(
    this: HTMLElement,
  ) {
    return this.tagName === 'BUTTON'
      ? new DOMRect(left, top, 100, 32)
      : new DOMRect(0, 0, 220, 115);
  });
};

describe('useAnchoredPosition', () => {
  afterEach(() => vi.restoreAllMocks());

  it('places the open popup under its anchor, its margin used as the gap', () => {
    setAnchorBox(300, 200);
    render(<Harness isOpen />);
    const { style, dataset } = screen.getByTestId('popup');
    expect([style.top, style.left, dataset.side]).toEqual(['332px', '200px', 'bottom']);
  });

  it('lines up the end edges and exposes the anchor width to CSS', () => {
    setAnchorBox(300, 200);
    render(<Harness isOpen align="end" />);
    const { style } = screen.getByTestId('popup');
    expect([style.left, style.getPropertyValue('--popup-anchor-width')]).toEqual(['80px', '100px']);
  });

  it('follows the anchor when anything scrolls', () => {
    setAnchorBox(300, 200);
    render(<Harness isOpen />);
    setAnchorBox(100, 200);
    fireEvent.scroll(screen.getByTestId('scroller'));
    expect(screen.getByTestId('popup').style.top).toBe('132px');
  });

  it('flips above the anchor when the bottom of the viewport is too close', () => {
    setAnchorBox(window.innerHeight - 40, 200);
    render(<Harness isOpen />);
    expect(screen.getByTestId('popup').dataset.side).toBe('top');
  });

  it('lines up the end edges on first open when the panel grows to the anchor width', () => {
    // Like the CSS: the panel is 80px of content, at least as wide as --popup-anchor-width.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBox(
      this: HTMLElement,
    ) {
      if (this.tagName === 'BUTTON') return new DOMRect(200, 300, 100, 32);
      const minWidth = Number.parseFloat(this.style.getPropertyValue('--popup-anchor-width')) || 0;
      return new DOMRect(0, 0, Math.max(80, minWidth), 64);
    });
    render(<Harness isOpen align="end" />);
    expect(screen.getByTestId('popup').style.left).toBe('200px');
  });
});
