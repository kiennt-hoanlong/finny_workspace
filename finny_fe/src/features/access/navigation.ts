import { EPermissionAction, hasPermission } from '@finny/shared';

import type { IAdminTab, ICatalogGroup, ISidebarModule, ISystemSection } from '@/constants';

/**
 * The modules of the side menu a user holding `permissions` at the working company may open
 * (FIN-01 QT-26): View on any permission module of the entry. An entry that names none is open
 * to everyone; the one that holds the list of users, to an active director too (QT-10a f).
 */
export const getVisibleModules = (
  modules: readonly ISidebarModule[],
  permissions: readonly string[],
  isApprovalParticipant = false,
  isActiveDirector = false,
): ISidebarModule[] =>
  modules.filter(
    ({ viewModules, isForApprovalParticipants = false, isForActiveDirector = false }) =>
      viewModules === undefined ||
      (isForApprovalParticipants && isApprovalParticipant) ||
      (isForActiveDirector && isActiveDirector) ||
      viewModules.some((module) => hasPermission(permissions, module, EPermissionAction.View)),
  );

/**
 * The "Hệ thống" overview for a user holding `permissions` at the working company (FIN-01
 * UC 4.12): a tile shows when its screen exists and the user may View its module (QT-33), the one
 * of the users to an active director too (QT-10a f); a section left without a tile is dropped.
 */
export const getVisibleSystemSections = (
  sections: readonly ISystemSection[],
  permissions: readonly string[],
  isActiveDirector = false,
): ISystemSection[] =>
  sections
    .map((section) => ({
      ...section,
      tiles: section.tiles.filter(
        ({ path, viewModule, isForActiveDirector = false }) =>
          path !== undefined &&
          ((isForActiveDirector && isActiveDirector) ||
            hasPermission(permissions, viewModule, EPermissionAction.View)),
      ),
    }))
    .filter(({ tiles }) => tiles.length > 0);

/**
 * The tabs of the "Quản trị" bar a user holding `permissions` may open (FIN-01 QT-33); the tab of
 * the users for an active director too (QT-10a f); the tab of "Xác nhận của Tổng giám đốc" for a
 * CEO or a requester (FIN-21 UC 4.9 bước 4).
 */
export const getVisibleAdminTabs = (
  tabs: readonly IAdminTab[],
  permissions: readonly string[],
  isApprovalParticipant = false,
  isActiveDirector = false,
): IAdminTab[] =>
  tabs.filter(({ viewModule, isForActiveDirector = false }) =>
    viewModule === null
      ? isApprovalParticipant
      : (isForActiveDirector && isActiveDirector) ||
        hasPermission(permissions, viewModule, EPermissionAction.View),
  );

/**
 * The "Danh mục" page for a user holding `permissions` at the working company: an entry shows
 * when the user may View its module; one whose screen only writes, when they may write there too,
 * which nobody may at an inactive company (QT-16.2). A group left without an entry is dropped.
 */
export const getVisibleCatalogGroups = (
  groups: readonly ICatalogGroup[],
  permissions: readonly string[],
  isCompanyActive: boolean,
): ICatalogGroup[] =>
  groups
    .map((group) => ({
      ...group,
      entries: group.entries.filter(
        ({ viewModule, writeAction }) =>
          hasPermission(permissions, viewModule, EPermissionAction.View) &&
          (writeAction === undefined ||
            (isCompanyActive && hasPermission(permissions, viewModule, writeAction))),
      ),
    }))
    .filter(({ entries }) => entries.length > 0);
