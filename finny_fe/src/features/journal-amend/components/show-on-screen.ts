/** The `ref` of a note that appears away from the button that caused it: brings it into view. */
export const showOnScreen = (node: HTMLElement | null): void => {
  node?.scrollIntoView?.({ block: 'nearest' });
};
