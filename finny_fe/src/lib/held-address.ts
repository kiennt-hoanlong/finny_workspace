import { useLayoutEffect } from 'react';

let isHeld = false;

/**
 * From now on a move of the history is not of the page on screen: it was refused, and the address
 * is somewhere else until React Router has undone it (or, after two fast Backs, until the user
 * answers).
 */
export const holdAddress = (): void => {
  isHeld = true;
};

export const letAddressGo = (): void => {
  isHeld = false;
};

/**
 * Keeps nuqs from reading an address that is held. Back changes the address before anyone can
 * refuse it, and nuqs would take the filters, the tab and the selected row from it: a dialog that
 * hangs on them would close with what was typed. For the root of the app alone. The order of the
 * listeners of the window does it: React Router listens since it was created, before anything
 * renders, and must hear of every move; nuqs listens from effects, which run after the layout
 * effects of the first render.
 */
export const useHeldAddress = (): void => {
  useLayoutEffect(() => {
    const keepBack = (event: PopStateEvent): void => {
      if (isHeld) event.stopImmediatePropagation();
    };
    window.addEventListener('popstate', keepBack);
    return () => window.removeEventListener('popstate', keepBack);
  }, []);
};
