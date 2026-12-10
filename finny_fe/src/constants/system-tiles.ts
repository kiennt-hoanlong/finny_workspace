import { EAuditModule } from '@finny/shared';

import { BuildingIcon, GridIcon, UsersIcon } from '@mindra-ui';

import { APP_PATHS } from './paths';

import type { ReactNode } from 'react';

import type { TIconProps } from '@mindra-ui';

/** One tile of the "Hệ thống" overview: the way to one screen (FIN-01 UC 4.12). */
export interface ISystemTile {
  id: string;
  /** Keys of the title and the description in the `common` namespace. */
  titleKey: `system.tile.${string}.title`;
  descriptionKey: `system.tile.${string}.description`;
  icon: (props: TIconProps) => ReactNode;
  /** The tile shows to a user who may View this permission module (FIN-01 QT-33). */
  viewModule: EAuditModule;
  /** Where the tile leads. A tile without it is not shown: its screen does not exist yet. */
  path?: string;
}

export interface ISystemSection {
  id: string;
  titleKey: `system.section.${string}`;
  tiles: ISystemTile[];
}

const tile = (
  id: string,
  icon: ISystemTile['icon'],
  viewModule: EAuditModule,
  path?: string,
): ISystemTile => ({
  id,
  titleKey: `system.tile.${id}.title`,
  descriptionKey: `system.tile.${id}.description`,
  icon,
  viewModule,
  path,
});

/**
 * The tiles whose screen exists, in the order of the design (Figma "Hệ thống — tổng quan"). A
 * screen that ships adds its tile here, with its section when it is the first of it.
 */
export const SYSTEM_SECTIONS: ISystemSection[] = [
  {
    id: 'access',
    titleKey: 'system.section.access',
    tiles: [
      tile('users', UsersIcon, EAuditModule.Fin01, APP_PATHS.users),
      tile('companies', BuildingIcon, EAuditModule.Fin01, APP_PATHS.companies),
      tile('departments', GridIcon, EAuditModule.Fin01Hr, APP_PATHS.departments),
    ],
  },
];

/** One tab of the "Quản trị" tab bar: the way between the administration screens. */
export interface IAdminTab {
  id: string;
  /** Key of the label in the `common` namespace. */
  labelKey: `admin.tab.${string}`;
  path: string;
  /** The tab shows to a user who may View this permission module (FIN-01 QT-33). */
  viewModule: EAuditModule;
}

/**
 * The tabs of the "Quản trị" bar whose screen exists, in the order of the design (Figma
 * 739:96211, 736:295173). A screen that ships adds its tab here.
 */
export const ADMIN_TABS: IAdminTab[] = [
  {
    id: 'users',
    labelKey: 'admin.tab.users',
    path: APP_PATHS.users,
    viewModule: EAuditModule.Fin01,
  },
  {
    id: 'companies',
    labelKey: 'admin.tab.companies',
    path: APP_PATHS.companies,
    viewModule: EAuditModule.Fin01,
  },
  {
    id: 'departments',
    labelKey: 'admin.tab.departments',
    path: APP_PATHS.departments,
    viewModule: EAuditModule.Fin01Hr,
  },
];
