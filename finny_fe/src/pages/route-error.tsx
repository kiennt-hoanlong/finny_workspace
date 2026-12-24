import { useNavigate, useRouteError } from 'react-router';

import { ErrorState } from '@/components/common';
import { isApiError } from '@/lib';

/** Error boundary of the pages; the header stays usable. React Router logs the cause. */
export const RouteError = () => {
  const navigate = useNavigate();
  const error = useRouteError();
  const handleRetry = (): void => {
    void navigate(0);
  };

  return (
    <ErrorState
      error={error}
      onRetry={handleRetry}
      requestId={isApiError(error) ? error.requestId : undefined}
    />
  );
};
