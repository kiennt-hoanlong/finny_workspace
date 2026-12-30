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

/**
 * jsdom has no ResizeObserver: this one remembers what it watches, and `resize(element)` does what
 * a browser does once a watched element changed size. Undo it with `vi.unstubAllGlobals()`.
 */
const stubResizeObserver = () => {
  const observers = new Set<{ targets: Set<Element>; onResize: (target: Element) => void }>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly #targets = new Set<Element>();

      constructor(onResize: ResizeObserverCallback) {
        const sizes = { borderBoxSize: [], contentBoxSize: [], devicePixelContentBoxSize: [] };
        observers.add({
          targets: this.#targets,
          onResize: (target) => onResize([{ ...sizes, contentRect: new DOMRect(), target }], this),
        });
      }

      observe(target: Element) {
        this.#targets.add(target);
      }

      unobserve(target: Element) {
        this.#targets.delete(target);
      }

      disconnect() {
        this.#targets.clear();
      }
    },
  );
  return {
    resize: (element: Element) =>
      observers.forEach(({ targets, onResize }) => {
        if (targets.has(element)) onResize(element);
      }),
    watchedCount: () => [...observers].reduce((count, { targets }) => count + targets.size, 0),
  };
};

describe('useAnchoredPosition', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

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

  it('tells a panel the room it has, and places it by the height it then takes', () => {
    const anchorTop = window.innerHeight - 100;
    // Like the CSS: 2000px of content, never more than --popup-available-height.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBox(
      this: HTMLElement,
    ) {
      if (this.tagName === 'BUTTON') return new DOMRect(200, anchorTop, 100, 32);
      const room = this.style.getPropertyValue('--popup-available-height');
      return new DOMRect(0, 0, 220, room ? Number.parseFloat(room) : 2000);
    });
    render(<Harness isOpen />);
    const { style, dataset } = screen.getByTestId('popup');
    expect([dataset.side, style.getPropertyValue('--popup-available-height')]).toEqual([
      'top',
      `${anchorTop - 4}px`,
    ]);
    // From the top edge of the viewport to the gap above the anchor; the margin adds the gap.
    expect(style.top).toBe('-4px');
  });

  it('lines the end edges up again when the open popup grows, keeping its side and top', () => {
    const resizes = stubResizeObserver();
    // The anchor's bottom is 168px above the bottom of the viewport: a 115px popup fits below.
    let popupBox = new DOMRect(0, 0, 220, 115);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBox(
      this: HTMLElement,
    ) {
      return this.tagName === 'BUTTON'
        ? new DOMRect(200, window.innerHeight - 200, 100, 32)
        : popupBox;
    });
    render(<Harness isOpen align="end" />);
    // A count arrives in a menu item: 40px wider, and too tall now to fit below the anchor.
    popupBox = new DOMRect(0, 0, 260, 200);
    resizes.resize(screen.getByTestId('popup'));
    const { style, dataset } = screen.getByTestId('popup');
    expect([style.left, style.top, dataset.side]).toEqual([
      '40px',
      `${window.innerHeight - 168}px`,
      'bottom',
    ]);
  });

  it('stays under an anchor that grows while the popup is open', () => {
    const resizes = stubResizeObserver();
    let anchorHeight = 32;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBox(
      this: HTMLElement,
    ) {
      return this.tagName === 'BUTTON'
        ? new DOMRect(200, 300, 100, anchorHeight)
        : new DOMRect(0, 0, 220, 115);
    });
    render(<Harness isOpen />);
    anchorHeight = 50;
    resizes.resize(screen.getByRole('button', { name: 'Mở' }));
    expect(screen.getByTestId('popup').style.top).toBe('350px');
  });

  it('follows an anchor pushed down by something that appears above it', () => {
    const resizes = stubResizeObserver();
    setAnchorBox(300, 200);
    render(<Harness isOpen />);
    setAnchorBox(352, 200);
    resizes.resize(screen.getByTestId('scroller'));
    expect(screen.getByTestId('popup').style.top).toBe('384px');
  });

  it('keeps its side and top while what is around it changes and its anchor stays', () => {
    const resizes = stubResizeObserver();
    let anchorTop = window.innerHeight - 252;
    let popupHeight = 115;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBox(
      this: HTMLElement,
    ) {
      return this.tagName === 'BUTTON'
        ? new DOMRect(200, anchorTop, 100, 32)
        : new DOMRect(0, 0, 220, popupHeight);
    });
    render(<Harness isOpen />);
    // Pushed down first: the place it is given there is the one it keeps.
    anchorTop = window.innerHeight - 200;
    resizes.resize(document.body);
    // Too tall now to fit below the anchor: placed anew, it would jump above it.
    popupHeight = 200;
    resizes.resize(document.body);
    const { style, dataset } = screen.getByTestId('popup');
    expect([style.top, dataset.side]).toEqual([`${window.innerHeight - 168}px`, 'bottom']);
  });

  it('stops watching the popup, its anchor and what holds them once it closes', () => {
    const resizes = stubResizeObserver();
    setAnchorBox(300, 200);
    const { container, rerender } = render(<Harness isOpen />);
    const watchedWhileOpen = resizes.watchedCount();
    rerender(<Harness isOpen={false} />);
    // The popup, the anchor, the scroller, the container of the test, <body> and <html>.
    expect(container.parentElement).toBe(document.body);
    expect([watchedWhileOpen, resizes.watchedCount()]).toEqual([6, 0]);
  });
});
