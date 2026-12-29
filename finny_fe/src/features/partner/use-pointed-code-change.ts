import { useEffect, useRef } from 'react';

import { useLocation } from 'react-router';

import { getPartnerCodeChangeHash } from './config';

import type { RefObject } from 'react';

interface IPointedCodeChange {
  isPointedAt: boolean;
  /** For the link of the request, which takes the focus once the address points at it. */
  linkRef: RefObject<HTMLAnchorElement | null>;
}

/**
 * Takes the reader to a request in "Yêu cầu đổi mã" when the address points at it, as an old code of
 * the partner does (UC 4.3 step 1). Pressing that code once more leads there once more, though the
 * address stays the same: `key` is new.
 */
export const usePointedCodeChange = (id: string): IPointedCodeChange => {
  const { hash, key } = useLocation();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const isPointedAt = hash === getPartnerCodeChangeHash(id);

  useEffect(() => {
    if (!isPointedAt) return;
    linkRef.current?.focus({ preventScroll: true });
    linkRef.current?.scrollIntoView?.({ block: 'center' });
  }, [isPointedAt, key]);

  return { isPointedAt, linkRef };
};
