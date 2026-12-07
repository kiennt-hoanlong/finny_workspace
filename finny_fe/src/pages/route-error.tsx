import { useNavigate } from 'react-router';

import { ErrorState } from '@/components/common';

/** Error boundary of the pages; the header stays usable. React Router logs the cause. */
export const RouteError = () => {
  const navigate = useNavigate();
  const handleRetry = (): void => {
    void navigate(0);
  };

  return <ErrorState onRetry={handleRetry} />;
};
