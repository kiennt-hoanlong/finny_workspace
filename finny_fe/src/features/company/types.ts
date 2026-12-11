import type { IUpdateCompanyInput } from '@finny/shared';
import type { ReactNode } from 'react';

export interface IUpdateCompanyVariables {
  id: string;
  input: IUpdateCompanyInput;
}

export interface ICompanyListErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
}

/** A feature may not import the app's common components, so the page hands them in. */
export interface ICompanyListProps {
  /** Shown while the list loads. */
  loading: ReactNode;
  /** Shown in place of the list when it cannot be loaded. */
  renderError: (props: ICompanyListErrorProps) => ReactNode;
}
