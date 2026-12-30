import { useEffect, useRef } from 'react';

import { useLocation } from 'react-router';

import type { RefObject } from 'react';

/**
 * Takes the reader to the part of the page the address points at: the element given the ref takes
 * the focus, in the middle of the screen. `pointedAt` names that part once it is there, and is
 * `null` until then, or while the address points elsewhere. The same link pressed once more leads
 * there once more, though the address stays the same: `key` is new.
 */
export const usePointedRef = <TElement extends HTMLElement>(
  pointedAt: string | null,
): RefObject<TElement | null> => {
  const { key } = useLocation();
  const ref = useRef<TElement>(null);

  useEffect(() => {
    if (pointedAt === null) return;
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView?.({ block: 'center' });
  }, [pointedAt, key]);

  return ref;
};
