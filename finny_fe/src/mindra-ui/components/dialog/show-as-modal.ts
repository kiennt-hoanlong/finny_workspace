/** The modals in the page, in the order they opened: the last one still open is on top. */
const modals: HTMLDialogElement[] = [];

/** Whether `node` is the modal on top, the only one the keyboard is for. */
export const isTopModal = (node: HTMLDialogElement | null): boolean =>
  node !== null && modals.findLast((modal) => modal.open) === node;

/**
 * Ref callback that opens a native <dialog> as a modal: focus stays inside, Escape fires
 * `cancel`, and closing (on unmount) returns the focus to the element that opened it.
 */
export const showAsModal = (node: HTMLDialogElement | null) => {
  if (!node) return undefined;
  if (!node.open) node.showModal();
  modals.push(node);
  return () => {
    modals.splice(modals.indexOf(node), 1);
    node.close();
  };
};
