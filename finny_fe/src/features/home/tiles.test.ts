import {
  composePermissionCode,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';

import { EHomeTileId, HOME_TILES_BY_ROLE } from '@/constants';

import { getRoleHomeTiles, sortHomeTiles } from './tiles';

import type { IHomeTile, THomeTileId } from '@/constants';

const view = (module: EAuditModule): string =>
  composePermissionCode(module, EPermissionAction.View);

const VIEW_ALL = Object.values(EAuditModule).map(view);
const HR_TILES = [EHomeTileId.Departments, EHomeTileId.Employees];

const idsOf = (roles: ECompanyRole[], permissions = VIEW_ALL): THomeTileId[] =>
  getRoleHomeTiles(HOME_TILES_BY_ROLE, roles, permissions).map(({ id }) => id);

const tile = (id: THomeTileId): IHomeTile => ({ id, title: id, to: `/${id}` });

describe('getRoleHomeTiles', () => {
  it('gives Nhân sự the departments, then the employees (H01)', () => {
    expect(idsOf([ECompanyRole.Hr], [view(EAuditModule.Fin01Hr)])).toEqual(HR_TILES);
  });

  it('leaves out a tile whose module the user may not view (E02)', () => {
    expect(idsOf([ECompanyRole.Hr], [view(EAuditModule.Fin01)])).toEqual([]);
  });

  it('leaves out a tile whose screen does not exist yet (issue #113)', () => {
    const hrTiles = HOME_TILES_BY_ROLE[ECompanyRole.Hr]?.map((each) =>
      each.id === EHomeTileId.Departments ? { ...each, path: undefined } : each,
    );
    const tiles = getRoleHomeTiles({ [ECompanyRole.Hr]: hrTiles }, [ECompanyRole.Hr], VIEW_ALL);

    expect(tiles.map(({ id }) => id)).toEqual([EHomeTileId.Employees]);
  });

  it.each([ECompanyRole.Cashier, ECompanyRole.Requester, ECompanyRole.Manager, ECompanyRole.Ceo])(
    'gives %s no tile, whatever they may view (E04, E05)',
    (role) => {
      expect(idsOf([role])).toEqual([]);
    },
  );

  it('gives a CEO who is Nhân sự as well the tiles of Nhân sự (E05)', () => {
    expect(idsOf([ECompanyRole.Ceo, ECompanyRole.Hr])).toEqual(HR_TILES);
  });

  it('gives a tile two roles share once', () => {
    const shared = HOME_TILES_BY_ROLE[ECompanyRole.Hr];
    const tiles = getRoleHomeTiles(
      { [ECompanyRole.Hr]: shared, [ECompanyRole.Manager]: shared },
      [ECompanyRole.Hr, ECompanyRole.Manager],
      VIEW_ALL,
    );

    expect(tiles.map(({ id }) => id)).toEqual(HR_TILES);
  });
});

describe('sortHomeTiles', () => {
  it('puts the tiles in the common order, wherever they come from (E06)', () => {
    const tiles = [EHomeTileId.PendingApprovals, EHomeTileId.Employees, EHomeTileId.Departments];

    expect(sortHomeTiles(tiles.map(tile)).map(({ id }) => id)).toEqual([
      EHomeTileId.Departments,
      EHomeTileId.Employees,
      EHomeTileId.PendingApprovals,
    ]);
  });

  it('leaves out the tile of a source that has nothing to show (E06)', () => {
    expect(sortHomeTiles([null, tile(EHomeTileId.Employees)])).toEqual([
      tile(EHomeTileId.Employees),
    ]);
  });
});
