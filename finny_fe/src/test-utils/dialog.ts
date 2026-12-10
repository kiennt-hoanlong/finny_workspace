const cancelOpenDialogOnEscape = (event: KeyboardEvent): void => {
  if (event.key !== 'Escape') return;
  document.querySelector('dialog[open]')?.dispatchEvent(new Event('cancel', { cancelable: true }));
};

/**
 * jsdom has no modal dialog (mindra-ui `Dialog`, `SidebarDrawer`): stand in for the browser for
 * the rest of the test file. `showModal` and `close` toggle `open`, and Escape fires `cancel` on
 * the open dialog, as browsers do.
 */
export const stubModalDialogs = (): void => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  document.addEventListener('keydown', cancelOpenDialogOnEscape);
};
