import { useLayoutEffect, useRef } from 'react';

import { PUT_ASIDE_ATTRIBUTE } from './filling-in';

import type { RefObject } from 'react';

interface IDialogAside {
  dialog: HTMLDialogElement;
  /** What had the focus before the dialog, and gets it back from the browser when it closes. */
  opener: Element | null;
}

interface IPutAside {
  /** From the bottom up, as they are to be opened again. */
  dialogs: IDialogAside[];
  focused: Element | null;
}

const findOpenDialogs = (page: HTMLElement): HTMLDialogElement[] => [
  ...page.querySelectorAll<HTMLDialogElement>('dialog[open]'),
];

const findFocused = (page: HTMLElement): Element | null =>
  page.contains(document.activeElement) ? document.activeElement : null;

const focusOn = (element: Element | null): void => {
  if (element instanceof HTMLElement) element.focus({ preventScroll: true });
};

const closeForNow = (dialog: HTMLDialogElement): void => {
  dialog.close();
  dialog.toggleAttribute(PUT_ASIDE_ATTRIBUTE, true);
};

/** Closes the dialogs of the page, the one on top first, and keeps where each gave the focus to. */
const putAside = (page: HTMLElement): IPutAside => {
  const focused = findFocused(page);
  const dialogs: IDialogAside[] = [];
  // Only what is rendered takes a focus. Nothing is painted before this is hidden again.
  page.toggleAttribute('hidden', false);
  findOpenDialogs(page)
    .toReversed()
    .forEach((dialog) => {
      closeForNow(dialog);
      dialogs.unshift({ dialog, opener: findFocused(page) });
    });
  page.toggleAttribute('hidden', true);
  return { dialogs, focused };
};

const bringBack = ({ dialogs, focused }: IPutAside): void => {
  dialogs.forEach(({ dialog }) => dialog.toggleAttribute(PUT_ASIDE_ATTRIBUTE, false));
  // Another page may have opened instead: nothing of this one is in the document then.
  const reopened = dialogs.filter(({ dialog }) => dialog.isConnected && !dialog.open);
  reopened.forEach(({ dialog, opener }) => {
    focusOn(opener);
    dialog.showModal();
  });
  const top = reopened.at(-1)?.dialog;
  // A dialog that opened meanwhile has the focus to itself; so has an element outside the page the
  // user went to, such as the menu.
  const isFocusFree = top ? top.contains(focused) : document.activeElement === document.body;
  if (isFocusFree) focusOn(focused);
};

/**
 * Hiding a page leaves its modal dialogs in the top layer of the browser: unseen, they still keep
 * the pointer and the keyboard from the rest of the document, and Escape still closes them. So
 * while `isHidden` they are closed, those that open meanwhile too, and then opened again as they
 * were, with the focus back where it was. Only the native elements are touched: React and the
 * owner of a dialog hear nothing of it, as `close()` fires no `cancel`, and what was typed stays
 * in the tree.
 */
export const usePutAside = (page: RefObject<HTMLElement | null>, isHidden: boolean): void => {
  const aside = useRef<IPutAside | null>(null);

  useLayoutEffect(() => {
    const node = page.current;
    if (!isHidden) {
      if (aside.current) bringBack(aside.current);
      aside.current = null;
      return undefined;
    }
    if (!node) return undefined;
    aside.current ??= putAside(node);
    const { dialogs } = aside.current;
    const late = new MutationObserver(() => {
      findOpenDialogs(node).forEach((dialog) => {
        closeForNow(dialog);
        if (!dialogs.some((held) => held.dialog === dialog)) dialogs.push({ dialog, opener: null });
      });
    });
    late.observe(node, { attributes: true, attributeFilter: ['open'], subtree: true });
    return () => late.disconnect();
  }, [page, isHidden]);
};
