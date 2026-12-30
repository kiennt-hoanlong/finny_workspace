import { useRef } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';

import { useDismiss } from './use-dismiss';

import type { TDismissReason } from './use-dismiss';

const Harness = ({
  isOpen,
  onDismiss,
}: {
  isOpen: boolean;
  onDismiss: (reason: TDismissReason) => void;
}) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  useDismiss({ isOpen, refs: [triggerRef, popupRef], onDismiss });
  return (
    <>
      <button ref={triggerRef} type="button">
        Mở
      </button>
      <div ref={popupRef}>
        <button type="button">Trong menu</button>
      </div>
      <button type="button">Bên ngoài</button>
    </>
  );
};

/** A popup inside another one and opened after it, as a Date Input calendar in a Popover. */
const NestedHarness = ({
  isInnerOpen,
  onDismiss,
}: {
  isInnerOpen: boolean;
  onDismiss: (popup: 'outer' | 'inner', reason: TDismissReason) => void;
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  useDismiss({ isOpen: true, refs: [outerRef], onDismiss: (reason) => onDismiss('outer', reason) });
  useDismiss({
    isOpen: isInnerOpen,
    refs: [innerRef],
    onDismiss: (reason) => onDismiss('inner', reason),
  });
  return (
    <div ref={outerRef}>
      <div ref={innerRef}>
        <button type="button">Trong lịch</button>
      </div>
    </div>
  );
};

type TPopupName = 'outer' | 'first' | 'second';

const popupNames: TPopupName[] = ['outer', 'first', 'second'];

/** One of several popups that the test opens and closes in any order. */
const NamedPopup = ({
  name,
  isOpen,
  onDismiss,
}: {
  name: TPopupName;
  isOpen: boolean;
  onDismiss: (popup: TPopupName, reason: TDismissReason) => void;
}) => {
  const popupRef = useRef<HTMLDivElement>(null);
  useDismiss({ isOpen, refs: [popupRef], onDismiss: (reason) => onDismiss(name, reason) });
  return <div ref={popupRef} />;
};

describe('useDismiss', () => {
  it('dismisses on a pointer press outside the trigger and the popup', () => {
    const onDismiss = vi.fn();
    render(<Harness isOpen onDismiss={onDismiss} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Bên ngoài' }));
    expect(onDismiss.mock.calls).toEqual([['outside']]);
  });

  it('ignores presses on the trigger and inside the popup', () => {
    const onDismiss = vi.fn();
    render(<Harness isOpen onDismiss={onDismiss} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Mở' }));
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Trong menu' }));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dismisses on Escape', () => {
    const onDismiss = vi.fn();
    render(<Harness isOpen onDismiss={onDismiss} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Trong menu' }), { key: 'Escape' });
    expect(onDismiss.mock.calls).toEqual([['escape']]);
  });

  it('keeps Escape from also closing a dialog around the popup', () => {
    render(<Harness isOpen onDismiss={vi.fn()} />);
    const isNotPrevented = fireEvent.keyDown(screen.getByRole('button', { name: 'Trong menu' }), {
      key: 'Escape',
    });
    expect(isNotPrevented).toBe(false);
  });

  it('stays open on an Escape that a control inside took for itself', () => {
    const onDismiss = vi.fn();
    render(
      // A Lookup does so to close its list.
      <div onKeyDown={(event) => event.preventDefault()} role="presentation">
        <Harness isOpen onDismiss={onDismiss} />
      </div>,
    );
    fireEvent.keyDown(screen.getByRole('button', { name: 'Trong menu' }), { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('leaves Escape to the popup opened last, then to the one under it', () => {
    const onDismiss = vi.fn();
    const { rerender } = render(<NestedHarness isInnerOpen={false} onDismiss={onDismiss} />);
    rerender(<NestedHarness isInnerOpen onDismiss={onDismiss} />);
    const day = screen.getByRole('button', { name: 'Trong lịch' });

    expect(fireEvent.keyDown(day, { key: 'Escape' })).toBe(false);
    expect(onDismiss.mock.calls).toEqual([['inner', 'escape']]);

    rerender(<NestedHarness isInnerOpen={false} onDismiss={onDismiss} />);
    fireEvent.keyDown(day, { key: 'Escape' });
    expect(onDismiss.mock.calls).toEqual([
      ['inner', 'escape'],
      ['outer', 'escape'],
    ]);
  });

  it('leaves Escape to the popup opened last when one under it closes first', () => {
    const onDismiss = vi.fn();
    const renderOpen = (...open: TPopupName[]) =>
      popupNames.map((name) => (
        <NamedPopup key={name} isOpen={open.includes(name)} name={name} onDismiss={onDismiss} />
      ));
    const { rerender } = render(renderOpen('outer'));
    rerender(renderOpen('outer', 'first'));
    rerender(renderOpen('outer', 'first', 'second'));
    // Two calendars of one panel: a press inside the second one closes the first one.
    rerender(renderOpen('outer', 'second'));

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDismiss.mock.calls).toEqual([['second', 'escape']]);
  });

  it('does nothing while closed', () => {
    const onDismiss = vi.fn();
    render(<Harness isOpen={false} onDismiss={onDismiss} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Bên ngoài' }));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
