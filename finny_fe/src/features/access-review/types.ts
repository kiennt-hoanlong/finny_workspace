import type { ReactNode } from 'react';

/** How a list of the feature shows its first load and a failed load: pages pass shared states. */
export interface IReviewListProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId?: string }) => ReactNode;
}
