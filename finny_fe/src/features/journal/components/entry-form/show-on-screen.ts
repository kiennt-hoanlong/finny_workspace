/** Brings into view a notice that appears away from the button that caused it. */
export const showOnScreen = (node: HTMLElement | null): void => {
  node?.scrollIntoView?.({ block: 'nearest' });
};

/**
 * Brings into view what opens under a row, from its first box: the arrow that opens it is at the
 * far end of the table, and the table may be scrolled that way.
 */
export const showRowDetail = (node: HTMLElement | null): void => {
  node?.scrollIntoView?.({ block: 'nearest', inline: 'start' });
};
