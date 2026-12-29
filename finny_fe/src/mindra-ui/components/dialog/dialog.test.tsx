import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './dialog';

/**
 * jsdom has no modal dialog: stand in for the browser. showModal/close toggle `open`, and
 * Escape fires `cancel` on the open dialog, as browsers do.
 */
const handleEscape = (event: KeyboardEvent) => {
  // Once every listener has run, as a browser does.
  queueMicrotask(() => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    document
      .querySelector('dialog[open]')
      ?.dispatchEvent(new Event('cancel', { cancelable: true }));
  });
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

  it('leaves the dialog under a nested one open when Escape is pressed on the nested one', () => {
    const onOuterChange = vi.fn();
    const onInnerChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOuterChange}>
        <DialogTitle>Thêm tài khoản con</DialogTitle>
        <Dialog open onOpenChange={onInnerChange}>
          <DialogTitle>Chưa có quy chế về tài khoản</DialogTitle>
        </Dialog>
      </Dialog>,
    );

    screen
      .getByRole('dialog', { name: 'Chưa có quy chế về tài khoản' })
      .dispatchEvent(new Event('cancel', { cancelable: true }));

    expect(onInnerChange).toHaveBeenCalledWith(false);
    expect(onOuterChange).not.toHaveBeenCalled();
  });

  it('asks to close on Escape', async () => {
    const onOpenChange = renderDialog(true);
    await userEvent.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('takes every Escape itself, before the browser makes it a request to close', () => {
    const onOpenChange = renderDialog(true);

    // `false`: the default of the key was prevented, so Chromium counts no refused request.
    const isLeftToBrowser = [1, 2, 3].map(() =>
      fireEvent.keyDown(document.body, { key: 'Escape' }),
    );

    expect(isLeftToBrowser).toEqual([false, false, false]);
    expect(onOpenChange).toHaveBeenCalledTimes(3);
  });

  it('gives Escape to the dialog opened last only', () => {
    const onFirstChange = vi.fn();
    const onSecondChange = vi.fn();
    const renderBoth = (isSecondOpen: boolean) => (
      <>
        <Dialog open onOpenChange={onFirstChange}>
          <DialogTitle>Sửa tài khoản</DialogTitle>
        </Dialog>
        <Dialog onOpenChange={onSecondChange} open={isSecondOpen}>
          <DialogTitle>Vẫn rời đi?</DialogTitle>
        </Dialog>
      </>
    );
    const { rerender } = render(renderBoth(false));
    rerender(renderBoth(true));

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onSecondChange).toHaveBeenCalledTimes(1);
    expect(onFirstChange).not.toHaveBeenCalled();

    rerender(renderBoth(false));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onSecondChange).toHaveBeenCalledTimes(1);
    expect(onFirstChange).toHaveBeenCalledTimes(1);
  });

  it('leaves alone an Escape that something inside has handled, or that ends a composition', () => {
    const onOpenChange = renderDialog(true);
    const button = screen.getByRole('button', { name: 'Huỷ' });
    button.addEventListener('keydown', (event) => event.preventDefault(), { once: true });

    fireEvent.keyDown(button, { key: 'Escape' });
    fireEvent.keyDown(button, { key: 'Escape', isComposing: true });

    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
