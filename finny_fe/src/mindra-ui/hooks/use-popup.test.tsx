import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { usePopup } from './use-popup';

import type { RefObject } from 'react';

const Harness = () => {
  const { triggerRef, popupRef, openState, isOpen, open, close } = usePopup<'first' | 'last'>({
    side: 'bottom',
    align: 'start',
  });
  return (
    <>
      <button
        ref={triggerRef as RefObject<HTMLButtonElement>}
        onClick={() => open('last')}
        type="button"
      >
        Mở
      </button>
      {isOpen ? (
        <div ref={popupRef}>
          <span>{openState}</span>
          <button onClick={() => close(true)} type="button">
            Đóng
          </button>
        </div>
      ) : null}
    </>
  );
};

describe('usePopup', () => {
  it('remembers what it was opened with', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }));
    expect(screen.getByText('last')).toBeInTheDocument();
  });

  it('closes and can give the focus back to the trigger', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }));
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    expect([screen.queryByText('last'), document.activeElement]).toEqual([
      null,
      screen.getByRole('button', { name: 'Mở' }),
    ]);
  });

  it('closes on Escape with the focus back on the trigger', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }));
    await userEvent.keyboard('{Escape}');
    expect([screen.queryByText('last'), document.activeElement]).toEqual([
      null,
      screen.getByRole('button', { name: 'Mở' }),
    ]);
  });
});
