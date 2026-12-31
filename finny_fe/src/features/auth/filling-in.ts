import { hasUnsavedChanges } from '@/lib';

/** On a dialog of a page that is hidden for now, closed until the page is back (`usePutAside`). */
export const PUT_ASIDE_ATTRIBUTE = 'data-put-aside';

/**
 * Whether leaving the page would drop what the user is filling in. Not every dialog reports its
 * changes, so an open one counts as such, and one put aside with its page.
 */
export const isFillingIn = (): boolean =>
  hasUnsavedChanges() ||
  document.querySelector(`dialog[open], dialog[${PUT_ASIDE_ATTRIBUTE}]`) !== null;
