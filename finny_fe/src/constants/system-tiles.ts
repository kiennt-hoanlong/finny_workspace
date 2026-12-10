import { EAuditModule } from '@finny/shared';

import { UsersIcon } from '@mindra-ui';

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
    tiles: [tile('users', UsersIcon, EAuditModule.Fin01, APP_PATHS.users)],
  },
];
