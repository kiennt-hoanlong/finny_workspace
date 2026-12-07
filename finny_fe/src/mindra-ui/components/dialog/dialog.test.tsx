import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './dialog';

/**
 * jsdom has no modal dialog: stand in for the browser. showModal/close toggle `open`, and
 * Escape fires `cancel` on the open dialog, as browsers do.
 */
const handleEscape = (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return;
  document.querySelector('dialog[open]')?.dispatchEvent(new Event('cancel', { cancelable: true }));
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  document.addEventListener('keydown', handleEscape);
});

afterAll(() => {
  document.removeEventListener('keydown', handleEscape);
});

const renderDialog = (open: boolean, onOpenChange = vi.fn()) => {
  render(
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogHeader>
        <DialogTitle>Xoá chứng từ?</DialogTitle>
        <DialogDescription>Chứng từ đã xoá không khôi phục được.</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <button type="button">Huỷ</button>
      </DialogFooter>
    </Dialog>,
  );
  return onOpenChange;
};

describe('Dialog', () => {
  it('opens as a modal named by its title and described by its description', () => {
    renderDialog(true);
    expect(screen.getByRole('dialog', { name: 'Xoá chứng từ?' })).toHaveAccessibleDescription(
      'Chứng từ đã xoá không khôi phục được.',
    );
  });

  it('stays out of the page while closed', () => {
    renderDialog(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks to close on Escape', async () => {
    const onOpenChange = renderDialog(true);
    await userEvent.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
