import { EPermissionAction, hasPermission } from '@finny/shared';

import type { INavigationItem } from './types';

/** The menu of the app, in order. A screen of a module joins with the `module` it belongs to. */
export const NAVIGATION_ITEMS: readonly INavigationItem[] = [
  { path: '/', labelKey: 'nav.home' },
  { path: '/products', labelKey: 'nav.products' },
];

/** The items a user holding `permissions` at the working company may open (FIN-01 QT-26). */
export const getVisibleNavigation = (
  items: readonly INavigationItem[],
  permissions: readonly string[],
): INavigationItem[] =>
  items.filter(
    ({ module }) =>
      module === undefined || hasPermission(permissions, module, EPermissionAction.View),
  );
