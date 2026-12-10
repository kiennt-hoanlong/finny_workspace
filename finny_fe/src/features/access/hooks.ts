import { hasPermission } from '@finny/shared';

import { ADMIN_TABS, SIDEBAR_MODULES, SYSTEM_SECTIONS } from '@/constants';
import { useSessionQuery } from '@/features/auth';

import { getVisibleAdminTabs, getVisibleModules, getVisibleSystemSections } from './navigation';

import type { EAuditModule, EPermissionAction } from '@finny/shared';

import type { IAdminTab, ISidebarModule, ISystemSection } from '@/constants';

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

/** The entries of the side menu for the user at the working company; it follows a switch. */
export const useSidebarModules = (): ISidebarModule[] =>
  getVisibleModules(SIDEBAR_MODULES, useSessionQuery().data?.permissions ?? []);

/** The tiles of the "Hệ thống" overview for the user at the working company. */
export const useSystemSections = (): ISystemSection[] =>
  getVisibleSystemSections(SYSTEM_SECTIONS, useSessionQuery().data?.permissions ?? []);

/** The tabs of the "Quản trị" bar for the user at the working company. */
export const useAdminTabs = (): IAdminTab[] =>
  getVisibleAdminTabs(ADMIN_TABS, useSessionQuery().data?.permissions ?? []);
