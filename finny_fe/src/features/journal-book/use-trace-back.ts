import { useLocation, useNavigate } from 'react-router';

import { isTraced } from '@/features/journal';

/**
 * "Quay lại" of a page a trace opened (chốt 1.1): one step back in the history. `null` on a page
 * opened any other way, which shows no such button.
 */
export const useTraceBack = (): (() => void) | null => {
  const location = useLocation();
  const navigate = useNavigate();

  if (!isTraced(location.state)) return null;
  return () => {
    void navigate(-1);
  };
};
