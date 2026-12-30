import { useEffect, useRef } from 'react';

/** What the button "Đã kiểm, bỏ dấu" is told by among the others of the page. */
const DISMISS_BUTTONS = '[data-dismiss-mark]';

const findButtons = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(DISMISS_BUTTONS),
];

/**
 * The button "Đã kiểm, bỏ dấu" goes with its mark, which would leave the keyboard at the top of the
 * page. Once the list is drawn without it, the focus goes to the button that takes its place, or to
 * the title of the page when there is none. The marks of an entry stand in its notice and under
 * several lines, so the buttons are looked for on the page. Give `buttonRef` to the button, with
 * `data-dismiss-mark`.
 */
export const useFocusAfterDismissal = () => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  /**
   * Of the button among those of the page, from its click until its mark is gone. Not told by the
   * mutation being pending: that may be over a moment before the list is drawn without the mark.
   */
  const place = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (place.current === null || document.activeElement !== document.body) return;
      const left = findButtons();
      const next = left[place.current] ?? left.at(-1) ?? document.querySelector('h1');
      next?.focus({ preventScroll: true });
    },
    [],
  );

  return {
    buttonRef,
    /** On the click: the button is about to go. */
    expectDismissal: (): void => {
      place.current = buttonRef.current ? findButtons().indexOf(buttonRef.current) : null;
    },
    /** The mark stays after all: when it goes later, it is not by this click. */
    forgetDismissal: (): void => {
      place.current = null;
    },
  };
};
