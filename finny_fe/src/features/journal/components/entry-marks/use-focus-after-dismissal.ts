import { useEffect, useRef } from 'react';

/** What the button "Đã kiểm, bỏ dấu" is told by among the others of the page. */
const DISMISS_BUTTONS = '[data-dismiss-mark]';

const findButtons = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(DISMISS_BUTTONS),
];

/**
 * The button "Đã kiểm, bỏ dấu" goes with its mark, which would leave the keyboard at the top of the
 * page. The focus goes to the button that takes its place, or to the title of the page once there is
 * none. The marks of an entry stand in its notice and under several lines, so the buttons are looked
 * for on the page. Give the ref to the button, with `data-dismiss-mark`.
 */
export const useFocusAfterDismissal = (isPending: boolean) => {
  const button = useRef<HTMLButtonElement>(null);
  /** Of the button among those of the page, for as long as its mark is being taken off. */
  const place = useRef<number | null>(null);

  useEffect(() => {
    place.current = isPending && button.current ? findButtons().indexOf(button.current) : null;
  }, [isPending]);

  useEffect(
    () => () => {
      if (place.current === null || document.activeElement !== document.body) return;
      const left = findButtons();
      const next = left[place.current] ?? left.at(-1) ?? document.querySelector('h1');
      next?.focus({ preventScroll: true });
    },
    [],
  );

  return button;
};
