/** The modals in the page, in the order they opened: the last one still open is on top. */
const modals: HTMLDialogElement[] = [];

/** Whether `node` is the modal on top, the only one the keyboard is for. */
export const isTopModal = (node: HTMLDialogElement | null): boolean =>
  node !== null && modals.findLast((modal) => modal.open) === node;

/** What opened a modal that was closed under another one: the browser could not go back to it. */
let missedOpener: Element | null = null;

/** Nothing on screen has the focus: the page itself, or what is in a dialog closed already. */
const isFocusLost = (): boolean => {
  const { activeElement } = document;
  return (
    !activeElement ||
    activeElement === document.body ||
    activeElement.closest('dialog:not([open])') !== null
  );
};

/** Gives the focus back to what opened a modal, unless something on screen has it already. */
const giveFocusBack = (opener: Element | null): void => {
  if (opener instanceof HTMLElement && isFocusLost()) opener.focus({ preventScroll: true });
};

/**
 * Ref callback that opens a native <dialog> as a modal: focus stays inside, Escape fires
 * `cancel`, and closing (on unmount) returns the focus to the element that opened it. Two closed at
 * once, a form and the question over it, go from the lower one up: the browser cannot focus a page
 * still covered by the upper one, so the focus is given back once that is closed too. A save may
 * also sort the list anew as its dialog closes: a row that moves loses the focus its button was
 * just given, so it is given once more after React has moved the rows.
 */
export const showAsModal = (node: HTMLDialogElement | null) => {
  if (!node) return undefined;
  const opener = document.activeElement;
  if (!node.open) node.showModal();
  modals.push(node);
  return () => {
    // Closed already, as while the page is put aside, it is under nothing.
    const isCovered = node.open && modals.findLast((modal) => modal.open) !== node;
    modals.splice(modals.indexOf(node), 1);
    node.close();
    if (isCovered) {
      missedOpener ??= opener;
      return;
    }
    const returnTo = missedOpener ?? opener;
    missedOpener = null;
    giveFocusBack(returnTo);
    queueMicrotask(() => giveFocusBack(returnTo));
  };
};
