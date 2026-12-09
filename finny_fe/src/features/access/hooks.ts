import { hasPermission } from '@finny/shared';

import { useSessionQuery } from '@/features/auth';

import { getVisibleNavigation, NAVIGATION_ITEMS } from './navigation';

import type { EAuditModule, EPermissionAction } from '@finny/shared';

import type { INavigationItem } from './types';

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

export const useNavigation = (): INavigationItem[] =>
  getVisibleNavigation(NAVIGATION_ITEMS, useSessionQuery().data?.permissions ?? []);
