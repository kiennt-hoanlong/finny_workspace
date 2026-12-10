import { EPermissionAction, hasPermission } from '@finny/shared';

import type { ISidebarModule, ISystemSection } from '@/constants';

/**
 * The modules of the side menu a user holding `permissions` at the working company may open
 * (FIN-01 QT-26): View on any permission module of the entry. An entry that names none is open
 * to everyone.
 */
export const getVisibleModules = (
  modules: readonly ISidebarModule[],
  permissions: readonly string[],
): ISidebarModule[] =>
  modules.filter(
    ({ viewModules }) =>
      viewModules === undefined ||
      viewModules.some((module) => hasPermission(permissions, module, EPermissionAction.View)),
  );

/**
 * The "Hệ thống" overview for a user holding `permissions` at the working company (FIN-01
 * UC 4.12): a tile shows when its screen exists and the user may View its module (QT-33); a
 * section left without a tile is dropped.
 */
export const getVisibleSystemSections = (
  sections: readonly ISystemSection[],
  permissions: readonly string[],
): ISystemSection[] =>
  sections
    .map((section) => ({
      ...section,
      tiles: section.tiles.filter(
        ({ path, viewModule }) =>
          path !== undefined && hasPermission(permissions, viewModule, EPermissionAction.View),
      ),
    }))
    .filter(({ tiles }) => tiles.length > 0);
