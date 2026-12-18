import { useLocation, useNavigate } from 'react-router';

/** What a page opened by a trace carries in `location.state` (chốt 1.1; `TRACE_STATE` of UF-4). */
const isTraceState = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && 'trace' in state && state.trace === true;

/**
 * "Quay lại" of a page a trace opened: one step back in the history. `null` on a page opened any
 * other way, which shows no such button.
 */
export const useTraceBack = (): (() => void) | null => {
  const location = useLocation();
  const navigate = useNavigate();

  if (!isTraceState(location.state)) return null;
  return () => {
    void navigate(-1);
  };
};
