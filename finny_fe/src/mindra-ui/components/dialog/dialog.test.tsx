import { useState } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './dialog';

/** A form that asks before it is left, its question in the form's dialog or beside it. */
const Page = ({ isNested }: { isNested: boolean }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const leave = (): void => {
    setIsAsking(false);
    setIsOpen(false);
  };
  const question = (
    <Dialog onOpenChange={() => setIsAsking(false)} open={isAsking}>
      <DialogTitle>Leave?</DialogTitle>
      <button onClick={leave} type="button">
        Leave anyway
      </button>
    </Dialog>
  );
  return (
    <>
      <button onClick={() => setIsOpen(true)} type="button">
        Edit
      </button>
      <Dialog onOpenChange={() => setIsAsking(true)} open={isOpen}>
        <DialogTitle>Form</DialogTitle>
        <button onClick={() => setIsAsking(true)} type="button">
          Cancel
        </button>
        {isNested ? question : null}
      </Dialog>
      {isNested ? null : question}
    </>
  );
};

/** A list whose rows a save sorts anew, each with the button that opens the dialog. */
const SortedList = () => {
  const [names, setNames] = useState(['Vietcombank', 'Techcombank']);
  const [isOpen, setIsOpen] = useState(false);
  const save = (): void => {
    setNames(names.toReversed());
    setIsOpen(false);
  };
  return (
    <>
      <ul>
        {names.map((name) => (
          <li key={name}>
            <button onClick={() => setIsOpen(true)} type="button">
              {name}
            </button>
          </li>
        ))}
      </ul>
      {/* Taken out by its parent, it closes before the rows move. */}
      {isOpen ? (
        <Dialog open onOpenChange={setIsOpen}>
          <DialogTitle>Edit</DialogTitle>
          <button onClick={save} type="button">
            Save
          </button>
        </Dialog>
      ) : null}
    </>
  );
};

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

describe('a dialog that closes as the list behind it is sorted anew', () => {
  it.each(['Vietcombank', 'Techcombank'])(
    'gives the focus back to the row it was opened from: %s',
    async (name) => {
      render(<SortedList />);
      await userEvent.click(screen.getByRole('button', { name }));
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
        'Techcombank',
        'Vietcombank',
      ]);
      expect(screen.getByRole('button', { name })).toHaveFocus();
    },
  );
});

describe('two dialogs closed at once', () => {
  it.each([true, false])(
    'gives the focus back to what opened the first (nested: %s)',
    async (isNested) => {
      render(<Page isNested={isNested} />);
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      await userEvent.click(screen.getByRole('button', { name: 'Leave anyway' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus();
    },
  );
});
