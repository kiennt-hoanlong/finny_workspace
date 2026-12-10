import { hasPermission } from '@finny/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router';

import { SIDEBAR_MODULES } from '@/constants';
import { useSessionQuery } from '@/features/auth';

import { getVisibleModules } from './navigation';
import { screenCheckOptions } from './queries';

import type { EAuditModule, EPermissionAction } from '@finny/shared';

import type { ISidebarModule } from '@/constants';

/**
 * Whether the user holds the permission at the working company. `false` for a guest and while
 * the session loads. It only decides what the screen offers: the backend checks every request.
 */
export const usePermission = (module: EAuditModule, action: EPermissionAction): boolean =>
  hasPermission(useSessionQuery().data?.permissions ?? [], module, action);

/** `usePermission` for a write: also `false` while the working company is inactive (QT-16.2). */
export const useWritePermission = (module: EAuditModule, action: EPermissionAction): boolean => {
  const isCompanyActive = useSessionQuery().data?.activeCompany?.isActive === true;
  return usePermission(module, action) && isCompanyActive;
};

/**
 * FIN-01 NFR 11 for a page that needs one cell: whether the user may open it, `undefined` until
 * a signed-in session is read. When they may not, the server is told once, and logs the refusal.
 */
export const useScreenPermission = (
  module: EAuditModule,
  action: EPermissionAction,
): boolean | undefined => {
  const { data: user } = useSessionQuery();
  const { pathname } = useLocation();
  const isAllowed = user ? hasPermission(user.permissions, module, action) : undefined;
  useQuery({
    ...screenCheckOptions({ module, action, path: pathname }),
    enabled: isAllowed === false,
  });
  return isAllowed;
};

/** The entries of the side menu for the user at the working company; it follows a switch. */
export const useSidebarModules = (): ISidebarModule[] =>
  getVisibleModules(SIDEBAR_MODULES, useSessionQuery().data?.permissions ?? []);
