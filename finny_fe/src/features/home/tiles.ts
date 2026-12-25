import { EPermissionAction, hasPermission } from '@finny/shared';

import { HOME_TILE_ORDER } from '@/constants';

import type { ECompanyRole } from '@finny/shared';

import type { IHomeTile, IRoleHomeTile } from '@/constants';

type TTilesByRole = Partial<Record<ECompanyRole, readonly IRoleHomeTile[]>>;

type TReachableTile = IRoleHomeTile & { path: string };

/**
 * The tiles `roles` give a user holding `permissions` at the working company (FIN-01 UC 4.1
 * bước 6): each once, and only those whose screen exists and may be viewed. A tile is a shortcut:
 * the screen it leads to and the backend check the permission again.
 */
export const getRoleHomeTiles = (
  tilesByRole: TTilesByRole,
  roles: readonly ECompanyRole[],
  permissions: readonly string[],
): TReachableTile[] =>
  roles
    .flatMap((role) => tilesByRole[role] ?? [])
    .filter(
      (tile): tile is TReachableTile =>
        tile.path !== undefined &&
        tile.viewModules.some((module) =>
          hasPermission(permissions, module, EPermissionAction.View),
        ),
    )
    .filter(({ id }, index, tiles) => tiles.findIndex((tile) => tile.id === id) === index);

/**
 * The tiles of every source in the common order. A source with nothing to show, such as a count
 * of zero, hands in `null`.
 */
export const sortHomeTiles = (tiles: readonly (IHomeTile | null)[]): IHomeTile[] =>
  tiles
    .filter((tile) => tile !== null)
    .toSorted((a, b) => HOME_TILE_ORDER.indexOf(a.id) - HOME_TILE_ORDER.indexOf(b.id));
