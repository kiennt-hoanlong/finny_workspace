import { isApiError } from '@/lib';

import type { ReactNode } from 'react';

interface IErrorStateProps {
  onRetry: () => void;
  requestId: string | undefined;
}

/** What the page lends the screen while a list loads and when it cannot be read. */
export interface IScreenStates {
  loading: ReactNode;
  renderError: (props: IErrorStateProps) => ReactNode;
}

/** What `renderError` takes for a read that failed. */
export const toErrorStateProps = (error: unknown, onRetry: () => void): IErrorStateProps => ({
  onRetry,
  requestId: isApiError(error) ? error.requestId : undefined,
});
