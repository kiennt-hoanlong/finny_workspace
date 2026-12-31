import { EAuditModule } from '@finny/shared';

import {
  BanknoteIcon,
  BarChartIcon,
  BookIcon,
  BuildingIcon,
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

/** One module of the side menu. */
export interface ISidebarModule {
  id: string;
  /** Key of the label in the `common` namespace. */
  labelKey: `module.${string}`;
  /** The entry is marked on this path and on every path under it. */
  path: string;
  icon: (props: TIconProps) => ReactNode;
  /**
   * The entry shows to a user who may View any of these permission modules at the working
   * company (FIN-01 QT-26). Without it the entry shows to everyone: the overview, and the
   * modules that have no pages yet.
   */
  viewModules?: readonly EAuditModule[];
  /**
   * The entry also shows to whoever takes part in a request to the CEO, a CEO or a requester
   * (FIN-21 UC 4.9 bước 4), as `GET /approvals/access` tells.
   */
  isForApprovalParticipants?: boolean;
  /** The entry also shows to an active director, without the cell (FIN-01 QT-10a f). */
  isForActiveDirector?: boolean;
}

/** The two entries the home page of Xem báo cáo leads to as well. */
export const LEDGER_MODULE = {
  id: 'ledger',
  labelKey: 'module.ledger',
  path: APP_PATHS.ledger,
  icon: BookIcon,
  viewModules: [EAuditModule.Fin13],
} satisfies ISidebarModule;
export const CATALOGS_MODULE = {
  id: 'catalogs',
  labelKey: 'module.catalogs',
  path: APP_PATHS.catalogs,
  icon: ListIcon,
  viewModules: [EAuditModule.Fin02, EAuditModule.Fin03],
} satisfies ISidebarModule;

/**
 * Figma "Sidebar" → "Phân hệ", in the order of the design, less "Đề nghị & duyệt": the requests that
 * wait open from the account menu and the home page (FIN-01 UC 4.2, TASK-1550). A module adds its entry here, its
 * path to `APP_PATHS`, its label to `module.*` in every locale and the permission modules of
 * its pages to `viewModules`; the menu needs no change.
 */
export const SIDEBAR_MODULES: ISidebarModule[] = [
  { id: 'overview', labelKey: 'module.overview', path: APP_PATHS.overview, icon: HomeIcon },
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
  LEDGER_MODULE,
  { id: 'reports', labelKey: 'module.reports', path: APP_PATHS.reports, icon: BarChartIcon },
  CATALOGS_MODULE,
  {
    id: 'system',
    labelKey: 'module.system',
    path: APP_PATHS.system,
    icon: SettingsIcon,
    // FIN-21 joins when its first screen exists: until then its cell opens nothing here.
    viewModules: [EAuditModule.Fin01, EAuditModule.Fin01Hr, EAuditModule.Fin04],
    isForApprovalParticipants: true,
    isForActiveDirector: true,
  },
];
