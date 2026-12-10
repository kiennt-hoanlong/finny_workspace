import { EPermissionAction, hasPermission } from '@finny/shared';

import type { ISidebarModule } from '@/constants';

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
