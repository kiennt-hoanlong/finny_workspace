import { useRef } from 'react';

import { Outlet } from 'react-router';

import { usePutAside } from '../use-put-aside';
import { usePageCheck, useQuietSessionCheck } from '../use-session-check';
import styles from './session-gate.module.css';

import type { ReactNode } from 'react';

interface ISessionGateProps {
  /**
   * In the place of a page the browser brought back from its memory while the server cannot tell
   * whether its session still stands. Passed in, since a feature does not import `components/`.
   */
  renderError: (error: unknown, onRetry: () => void) => ReactNode;
}

/**
 * Around every page in the frame of the app: a page shows only after the server was asked whether
 * the session still stands (FIN-01 UC 4.1, 6a). A route under this one is checked without doing
 * anything itself; no page asks on its own.
 */
export const SessionGate = ({ renderError }: ISessionGateProps) => {
  const page = useRef<HTMLDivElement>(null);
  const { isMounted, isHidden, failure, retry } = usePageCheck();
  usePutAside(page, isHidden);
  useQuietSessionCheck(isMounted && !isHidden);

  return (
    <div aria-busy={isHidden ? !failure : false} className={styles.gate}>
      {failure ? renderError(failure.error, retry) : null}
      {isMounted ? (
        <div ref={page} className={styles.page} hidden={isHidden}>
          <Outlet />
        </div>
      ) : null}
    </div>
  );
};
