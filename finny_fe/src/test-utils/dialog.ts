/**
 * Escape while a modal dialog is open asks the browser to close it, which fires `cancel` on it.
 * A key a listener has handled (`preventDefault`) asks nothing, so this listens on `window`,
 * after every listener of the document, and lets such a key go.
 */
const cancelOpenDialogOnEscape = (event: KeyboardEvent): void => {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  document.querySelector('dialog[open]')?.dispatchEvent(new Event('cancel', { cancelable: true }));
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
