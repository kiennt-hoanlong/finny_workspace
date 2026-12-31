import { EAuditModule } from '@finny/shared';

import {
  BuildingIcon,
  FileCheckIcon,
  FileTextIcon,
  GridIcon,
  HistoryIcon,
  LockIcon,
  UsersIcon,
} from '@mindra-ui';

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
  /** The tile also shows to an active director, without the cell (FIN-01 QT-10a f). */
  isForActiveDirector?: boolean;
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

/** Two of the FIN-01 screens: the home page of Quản trị leads to them as well (BA, issue #114). */
export const USERS_TILE: ISystemTile = {
  ...tile('users', UsersIcon, EAuditModule.Fin01, APP_PATHS.users),
  isForActiveDirector: true,
};
export const COMPANIES_TILE = tile(
  'companies',
  BuildingIcon,
  EAuditModule.Fin01,
  APP_PATHS.companies,
);

/** The two screens of FIN-01-HR, which the home page of Nhân sự leads to as well. */
export const DEPARTMENTS_TILE = tile(
  'departments',
  GridIcon,
  EAuditModule.Fin01Hr,
  APP_PATHS.departments,
);
export const EMPLOYEES_TILE = tile(
  'employees',
  FileTextIcon,
  EAuditModule.Fin01Hr,
  APP_PATHS.employees,
);

/** The section of "Nhật ký và kiểm toán": who may not view FIN-21 does not get it. */
export const AUDIT_SECTION_ID = 'audit';

/**
 * The tiles whose screen exists, in the order of the design (Figma "Hệ thống — tổng quan"). A
 * screen that ships adds its tile here, with its section when it is the first of it.
 */
export const SYSTEM_SECTIONS: ISystemSection[] = [
  {
    id: 'access',
    titleKey: 'system.section.access',
    tiles: [
      USERS_TILE,
      COMPANIES_TILE,
      DEPARTMENTS_TILE,
      EMPLOYEES_TILE,
      tile('roles', LockIcon, EAuditModule.Fin01, APP_PATHS.roles),
      tile('accessReview', FileCheckIcon, EAuditModule.Fin01, APP_PATHS.accessReview),
      tile('sessions', HistoryIcon, EAuditModule.Fin01, APP_PATHS.sessions),
    ],
  },
  {
    // FIN-21 UC-02: the first screen of "Nhật ký và kiểm toán".
    id: AUDIT_SECTION_ID,
    titleKey: 'system.section.audit',
    tiles: [tile('auditLogs', FileTextIcon, EAuditModule.Fin21, APP_PATHS.auditLogs)],
  },
];

/** One tab of the "Quản trị" tab bar: the way between the administration screens. */
export interface IAdminTab {
  id: string;
  /** Key of the label in the `common` namespace. */
  labelKey: `admin.tab.${string}`;
  path: string;
  /**
   * The tab shows to a user who may View this permission module (FIN-01 QT-33). `null`: to whoever
   * takes part in a request to the CEO instead, as `GET /approvals/access` tells (FIN-21 UC 4.9
   * bước 4).
   */
  viewModule: EAuditModule | null;
  /** The tab also shows to an active director, without the cell (FIN-01 QT-10a f). */
  isForActiveDirector?: boolean;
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
    isForActiveDirector: true,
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
  {
    id: 'employees',
    labelKey: 'admin.tab.employees',
    path: APP_PATHS.employees,
    viewModule: EAuditModule.Fin01Hr,
  },
  {
    id: 'roles',
    labelKey: 'admin.tab.roles',
    path: APP_PATHS.roles,
    viewModule: EAuditModule.Fin01,
  },
  {
    id: 'accessReview',
    labelKey: 'admin.tab.accessReview',
    path: APP_PATHS.accessReview,
    viewModule: EAuditModule.Fin01,
  },
  {
    id: 'sessions',
    labelKey: 'admin.tab.sessions',
    path: APP_PATHS.sessions,
    viewModule: EAuditModule.Fin01,
  },
  {
    id: 'auditLogs',
    labelKey: 'admin.tab.auditLogs',
    path: APP_PATHS.auditLogs,
    viewModule: EAuditModule.Fin21,
  },
  {
    id: 'ceoApprovals',
    labelKey: 'admin.tab.ceoApprovals',
    path: APP_PATHS.ceoApprovals,
    viewModule: null,
  },
];
