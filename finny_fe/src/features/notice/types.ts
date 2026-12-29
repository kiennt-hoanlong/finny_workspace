import type { INoticeListItem } from '@finny/shared';
import type { ReactNode } from 'react';

export interface INoticeListErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
  /** Why the read failed. */
  error: Error;
}

/** A feature does not import the app's common components, so the page hands them in. */
export interface INoticeReadProps {
  loading: ReactNode;
  renderError: (props: INoticeListErrorProps) => ReactNode;
}

/** The rows of the page that are marked, as `useRowSelection` of the grid tells them. */
export interface INoticeSelection {
  selectedIds: string[];
  allState: 'none' | 'some' | 'all';
  isSelected: (id: string) => boolean;
  toggle: (id: string) => void;
  toggleAll: () => void;
}

export interface INoticeRowActions {
  /** The row whose details are open, if any. */
  openId: string | null;
  onOpen: (id: string) => void;
  /** "Gửi lại" of one row: asks first. */
  onResend: (notice: INoticeListItem) => void;
}
