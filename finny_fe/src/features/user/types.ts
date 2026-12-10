import type { IUpdateUserInput } from '@finny/shared';
import type { ReactNode } from 'react';

export interface IUpdateUserVariables {
  id: string;
  input: IUpdateUserInput;
}

/** A sentence shown above the account after an action: its result, or why it was refused. */
export interface IUserNotice {
  tone: 'success' | 'warning' | 'destructive';
  text: string;
  /** A second line under `text`, where the design draws one. */
  detail?: string;
}

export interface IUserListErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
}

/** A feature may not import the app's common components, so the page hands them in. */
export interface IUserListProps {
  /** Shown while the first page loads. */
  loading: ReactNode;
  /** Shown in place of the list when it cannot be loaded. */
  renderError: (props: IUserListErrorProps) => ReactNode;
}
