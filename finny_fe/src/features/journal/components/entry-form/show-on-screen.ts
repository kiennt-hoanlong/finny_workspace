/** Brings into view a notice that appears away from the button that caused it. */
export const showOnScreen = (node: HTMLElement | null): void => {
  node?.scrollIntoView?.({ block: 'nearest' });
};
