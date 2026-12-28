import type { ReactNode } from 'react';

export interface IReviewListErrorProps {
  onRetry: () => void;
  requestId?: string;
  /** Why the list failed: its filters may have failed for another reason. */
  error: Error;
}

/** How a list of the feature shows its first load and a failed load: pages pass shared states. */
export interface IReviewListProps {
  loading: ReactNode;
  renderError: (props: IReviewListErrorProps) => ReactNode;
}
