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

  it('does nothing while closed', () => {
    const onDismiss = vi.fn();
    render(<Harness isOpen={false} onDismiss={onDismiss} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Bên ngoài' }));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
