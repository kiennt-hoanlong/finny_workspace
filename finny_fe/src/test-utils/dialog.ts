import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/**
 * Escape while a modal dialog is open asks the browser to close it, which fires `cancel` on it.
 * A key a listener has handled (`preventDefault`) asks nothing, so this decides once every
 * listener has run, and lets such a key go: the `Dialog` of mindra-ui handles its own.
 */
const cancelOpenDialogOnEscape = (event: KeyboardEvent): void => {
  if (event.key !== 'Escape') return;
  queueMicrotask(() => {
    if (event.defaultPrevented) return;
    document
      .querySelector('dialog[open]')
      ?.dispatchEvent(new Event('cancel', { cancelable: true }));
  });
};

/**
 * jsdom has no modal dialog (mindra-ui `Dialog`, `SidebarDrawer`): stand in for the browser for
 * the rest of the test file. `showModal` and `close` toggle `open`, and Escape fires `cancel` on
 * the open dialog unless a listener handled the key first, as browsers do.
 */
export const stubModalDialogs = (): void => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  window.addEventListener('keydown', cancelOpenDialogOnEscape);
};

/** What a browser can put the cursor in; a disabled control takes none. */
const FOCUSABLE = ['a[href]', 'button', 'input', 'select', 'textarea']
  .map((tag) => `${tag}:not(:disabled)`)
  .join(', ');

/**
 * Puts the cursor where a browser does when a modal dialog opens, in its first control: the
 * `showModal` above does not. Answers that control.
 */
export const focusAsOpened = (dialog: HTMLElement): HTMLElement => {
  const first = dialog.querySelector<HTMLElement>(FOCUSABLE);
  if (!first) throw new Error('The dialog has no control to put the cursor in');
  first.focus();
  return first;
};

/** Answers MSG-CHUNG-37, which asks before what was typed or chosen is lost. */
export const answerLeaveQuestion = async (answer: 'Ở lại' | 'Vẫn rời đi'): Promise<void> => {
  const question = await screen.findByRole('dialog', {
    name: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?',
  });
  await userEvent.click(within(question).getByRole('button', { name: answer }));
};
