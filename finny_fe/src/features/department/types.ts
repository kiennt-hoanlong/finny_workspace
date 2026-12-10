import type { IUpdateDepartmentInput } from '@finny/shared';
import type { ReactNode } from 'react';

export interface IUpdateDepartmentVariables {
  id: string;
  input: IUpdateDepartmentInput;
}

export interface IDepartmentTreeErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
}

/** A feature may not import the app's common components, so the page hands them in. */
export interface IDepartmentScreenProps {
  /** Shown while the tree loads. */
  loading: ReactNode;
  /** Shown in place of the tree when it cannot be loaded. */
  renderError: (props: IDepartmentTreeErrorProps) => ReactNode;
}
