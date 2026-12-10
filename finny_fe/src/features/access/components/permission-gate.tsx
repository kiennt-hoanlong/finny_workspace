import { useScreenPermission } from '../hooks';

import type { EAuditModule, EPermissionAction } from '@finny/shared';
import type { ReactNode } from 'react';

interface IPermissionGateProps {
  module: EAuditModule;
  action: EPermissionAction;
  /** What shows in the page's place for a user without the cell: the page passes `ForbiddenState`. */
  fallback: ReactNode;
  children: ReactNode;
}

/**
 * FIN-01 NFR 11: a page that needs one cell. Without it `fallback` shows in the page's place, the
 * page's own reads never start, and the server logs one rejected access to the address opened.
 */
export const PermissionGate = ({ module, action, fallback, children }: IPermissionGateProps) => {
  const isAllowed = useScreenPermission(module, action);
  if (isAllowed === undefined) return null;
  return isAllowed ? children : fallback;
};
