import { useScreenPermission } from '../hooks';
import { RefusedScreen } from './refused-screen';

import type { EAuditModule, EPermissionAction } from '@finny/shared';
import type { ReactNode } from 'react';

interface IPermissionGateProps {
  module: EAuditModule;
  action: EPermissionAction;
  /**
   * What shows in the page's place for a user without the cell. Without it they are led to the home
   * page, as the spec asks; the pages that still pass one are to drop it (TASK-1383, PR 2).
   */
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * FIN-01 NFR 11: a page that needs one cell. Without it the user is led to the home page and told why,
 * the page's own reads never start, and the server logs one rejected access to the address opened.
 * What reads for the page goes inside, in a component of its own.
 */
export const PermissionGate = ({
  module,
  action,
  fallback = <RefusedScreen />,
  children,
}: IPermissionGateProps) => {
  const isAllowed = useScreenPermission(module, action);
  if (isAllowed === undefined) return null;
  return isAllowed ? children : fallback;
};
