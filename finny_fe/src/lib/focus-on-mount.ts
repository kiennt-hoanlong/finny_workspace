/**
 * Ref callback that moves the focus to an element as it appears, e.g. a frame that tells how a
 * command ended or why it failed: the button that sent the command is gone or held by then, so
 * the focus would fall back to the page. Give the element `tabIndex={-1}`. Focusing it also
 * scrolls it into view. An alert (`role="alert"`) is not the element to focus: a screen reader
 * would read it twice, or cut it short. Focus a frame around it instead.
 */
export const focusOnMount = (node: HTMLElement | null): void => {
  node?.focus();
};
