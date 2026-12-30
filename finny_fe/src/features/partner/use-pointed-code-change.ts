import { useLocation } from 'react-router';

import { getPartnerCodeChangeHash } from './config';
import { usePointedRef } from './use-pointed-ref';

import type { IPartnerCodeChangeSummary } from '@finny/shared';
import type { RefObject } from 'react';

export interface IPointedCodeChange {
  /** The request the address points at, once it is among those read. */
  id: string | null;
  /** For the link of that request, which takes the focus. */
  linkRef: RefObject<HTMLAnchorElement | null>;
}

/**
 * Takes the reader to a request in "Yêu cầu đổi mã" when the address points at it, as an old code of
 * the partner does (UC 4.3 step 1). The card asks, not its rows: they come anew when the window
 * turns from a grid to a phone, which must not take the reader away from what they read since.
 */
export const usePointedCodeChange = (
  changes: readonly IPartnerCodeChangeSummary[] | undefined,
): IPointedCodeChange => {
  const { hash } = useLocation();
  const pointed = changes?.find((change) => hash === getPartnerCodeChangeHash(change.id));
  const id = pointed?.id ?? null;
  const linkRef = usePointedRef<HTMLAnchorElement>(id);

  return { id, linkRef };
};
