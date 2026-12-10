/**
 * A ref callback for a notice that appears away from the button that caused it: brings the
 * notice into view. jsdom has no `scrollIntoView`.
 */
export const showOnScreen = (node: HTMLElement | null): void => {
  node?.scrollIntoView?.({ block: 'nearest' });
};
