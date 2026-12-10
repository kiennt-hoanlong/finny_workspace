import type { ReactNode } from 'react';

export interface IMyProfileErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
}

/** A feature may not import the app's common components, so the page hands them in. */
export interface IMyProfileProps {
  /** Shown while the profile loads. */
  loading: ReactNode;
  /** Shown in place of the profile when it cannot be read. */
  renderError: (props: IMyProfileErrorProps) => ReactNode;
}
