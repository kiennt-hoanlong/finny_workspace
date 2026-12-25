import { hasPermission } from '@finny/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';

import { ADMIN_TABS, CATALOG_GROUPS, SIDEBAR_MODULES, SYSTEM_SECTIONS } from '@/constants';
import { isKeptToProfile, useFrameDataEnabled, useSessionQuery } from '@/features/auth';

import {
  getVisibleAdminTabs,
  getVisibleCatalogGroups,
  getVisibleModules,
  getVisibleSystemSections,
} from './navigation';
import { accessKeys, approvalAccessOptions, screenCheckOptions } from './queries';

import type { EAuditModule, EPermissionAction } from '@finny/shared';

import type { IAdminTab, ICatalogGroup, ISidebarModule, ISystemSection } from '@/constants';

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

/**
 * Whether the user takes part in a request to the CEO (FIN-21 UC 4.9 bước 4); `false` until the
 * session and the answer are read, and for someone who only has their profile.
 */
export const useIsApprovalParticipant = (): boolean => {
  const isEnabled = useFrameDataEnabled();
  const { data } = useQuery({ ...approvalAccessOptions(), enabled: isEnabled });
  return isEnabled && data?.isVisible === true;
};

/** Reads again whether the user takes part in a request, once they sent one. */
export const useRefreshApprovalAccess = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();
  return async () => queryClient.invalidateQueries({ queryKey: accessKeys.approvals() });
};

/**
 * The entries of the side menu for the user at the working company; it follows a switch. None for
 * someone who only has their profile, not even those open to everyone (FIN-01 UC 4.1, 5b and 5c).
 */
export const useSidebarModules = (): ISidebarModule[] => {
  const { data: user } = useSessionQuery();
  const isApprovalParticipant = useIsApprovalParticipant();
  if (user && isKeptToProfile(user)) return [];
  return getVisibleModules(SIDEBAR_MODULES, user?.permissions ?? [], isApprovalParticipant);
};

/** The tiles of the "Hệ thống" overview for the user at the working company. */
export const useSystemSections = (): ISystemSection[] =>
  getVisibleSystemSections(SYSTEM_SECTIONS, useSessionQuery().data?.permissions ?? []);

/** The tabs of the "Quản trị" bar for the user at the working company. */
export const useAdminTabs = (): IAdminTab[] =>
  getVisibleAdminTabs(
    ADMIN_TABS,
    useSessionQuery().data?.permissions ?? [],
    useIsApprovalParticipant(),
  );

/** The groups of the "Danh mục" page for the user at the working company. */
export const useCatalogGroups = (): ICatalogGroup[] =>
  getVisibleCatalogGroups(CATALOG_GROUPS, useSessionQuery().data?.permissions ?? []);
