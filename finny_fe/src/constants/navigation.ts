import {
  BanknoteIcon,
  BarChartIcon,
  BookIcon,
  BuildingIcon,
  FileCheckIcon,
  HomeIcon,
  LandmarkIcon,
  ListIcon,
  PercentIcon,
  ReceiptIcon,
  SettingsIcon,
  ShoppingBagIcon,
  UsersIcon,
  WrenchIcon,
} from '@mindra-ui';

import { APP_PATHS } from './paths';

import type { ReactNode } from 'react';

import type { TIconProps } from '@mindra-ui';

/**
 * One module of the side menu. Hiding by permission comes with FIN-01's permission check: an
 * entry will then name the permission that opens it, and `AppSidebar` will leave out the
 * entries the user lacks.
 */
export interface ISidebarModule {
  id: string;
  /** Key of the label in the `common` namespace. */
  labelKey: `module.${string}`;
  /** The entry is marked on this path and on every path under it. */
  path: string;
  icon: (props: TIconProps) => ReactNode;
}

/**
 * Figma "Sidebar" → "Phân hệ", in the order of the design. A module adds its entry here, its
 * path to `APP_PATHS` and its label to `module.*` in every locale; the menu needs no change.
 */
export const SIDEBAR_MODULES: ISidebarModule[] = [
  { id: 'overview', labelKey: 'module.overview', path: APP_PATHS.overview, icon: HomeIcon },
  { id: 'approvals', labelKey: 'module.approvals', path: APP_PATHS.approvals, icon: FileCheckIcon },
  { id: 'cash', labelKey: 'module.cash', path: APP_PATHS.cash, icon: BanknoteIcon },
  { id: 'bank', labelKey: 'module.bank', path: APP_PATHS.bank, icon: LandmarkIcon },
  {
    id: 'purchasing',
    labelKey: 'module.purchasing',
    path: APP_PATHS.purchasing,
    icon: ShoppingBagIcon,
  },
  { id: 'sales', labelKey: 'module.sales', path: APP_PATHS.sales, icon: ReceiptIcon },
  { id: 'tools', labelKey: 'module.tools', path: APP_PATHS.tools, icon: WrenchIcon },
  {
    id: 'fixedAssets',
    labelKey: 'module.fixedAssets',
    path: APP_PATHS.fixedAssets,
    icon: BuildingIcon,
  },
  { id: 'payroll', labelKey: 'module.payroll', path: APP_PATHS.payroll, icon: UsersIcon },
  { id: 'tax', labelKey: 'module.tax', path: APP_PATHS.tax, icon: PercentIcon },
  { id: 'ledger', labelKey: 'module.ledger', path: APP_PATHS.ledger, icon: BookIcon },
  { id: 'reports', labelKey: 'module.reports', path: APP_PATHS.reports, icon: BarChartIcon },
  { id: 'catalogs', labelKey: 'module.catalogs', path: APP_PATHS.catalogs, icon: ListIcon },
  { id: 'system', labelKey: 'module.system', path: APP_PATHS.system, icon: SettingsIcon },
];
