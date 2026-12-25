import { ECompanyRole } from '@finny/shared';

import { DEPARTMENTS_TILE, EMPLOYEES_TILE } from './system-tiles';

import type { ISystemTile } from './system-tiles';

/** The tiles of the home page (FIN-01 UC 4.1 bước 6). */
export const EHomeTileId = {
  Departments: 'departments',
  Employees: 'employees',
  /** Handed in by the feature that counts the requests, not by a role. */
  PendingApprovals: 'pendingApprovals',
} as const;

export type THomeTileId = (typeof EHomeTileId)[keyof typeof EHomeTileId];

/** One tile as the home page shows it, from the table below or from the feature it is about. */
export interface IHomeTile {
  id: THomeTileId;
  title: string;
  /** What waits there, e.g. a count. A tile without a figure has no such line. */
  figure?: string;
  description?: string;
  to: string;
}

/** A tile a role gives: the screen it leads to, in the words of the "Hệ thống" overview. */
export interface IRoleHomeTile extends Pick<
  ISystemTile,
  'titleKey' | 'descriptionKey' | 'viewModule' | 'path'
> {
  id: THomeTileId;
}

/** The order of the tiles, that of the menu, whatever roles the user holds (BA, issue #115). */
export const HOME_TILE_ORDER: readonly THomeTileId[] = [
  EHomeTileId.Departments,
  EHomeTileId.Employees,
  EHomeTileId.PendingApprovals,
];

/** What each role finds on the home page. A role with no line here has no tile of its own. */
export const HOME_TILES_BY_ROLE: Partial<Record<ECompanyRole, readonly IRoleHomeTile[]>> = {
  [ECompanyRole.Hr]: [
    { ...DEPARTMENTS_TILE, id: EHomeTileId.Departments },
    { ...EMPLOYEES_TILE, id: EHomeTileId.Employees },
  ],
};
