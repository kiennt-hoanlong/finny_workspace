import { AccountingRefusal } from '@/features/journal';
import { isApiError } from '@/lib';

import type { ReactNode } from 'react';

const FORBIDDEN = 403;

/** What the page hands to a screen of the feature: lint keeps `@/components` out of features. */
export interface ILedgerScreenSlots {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

interface ILedgerFailureProps extends Pick<ILedgerScreenSlots, 'renderError'> {
  error: unknown;
  onRetry: () => void;
}

/**
 * A read that failed: the refusal of FIN-13 mục 2.1 when the backend says the books are not for
 * this user, else the page's error state with a way to try again.
 */
export const LedgerFailure = ({ error, onRetry, renderError }: ILedgerFailureProps) => {
  if (isApiError(error) && error.status === FORBIDDEN) return <AccountingRefusal />;
  return renderError({ onRetry, requestId: isApiError(error) ? error.requestId : undefined });
};
