import type { ReactNode } from 'react';

export interface IAuditLogErrorProps {
  onRetry: () => void;
  requestId?: string;
  error: Error;
}

/** How the screen shows a first load and a failed load: the page passes the shared states. */
export interface IAuditLogListProps {
  loading: ReactNode;
  renderError: (props: IAuditLogErrorProps) => ReactNode;
}
