/**
 * Ref callback that opens a native <dialog> as a modal: focus stays inside, Escape fires
 * `cancel`, and closing (on unmount) returns the focus to the element that opened it.
 */
export const showAsModal = (node: HTMLDialogElement | null) => {
  if (!node) return undefined;
  if (!node.open) node.showModal();
  return () => node.close();
};
