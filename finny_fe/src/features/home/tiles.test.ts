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
const ADMIN_TILES = [EHomeTileId.Users, EHomeTileId.Companies];
const HR_TILES = [EHomeTileId.Departments, EHomeTileId.Employees];
const ACCOUNTING_TILES = [
  EHomeTileId.Drafts,
  EHomeTileId.Reconciliation,
  EHomeTileId.PayrollImports,
];
const REPORT_VIEWER_TILES = [EHomeTileId.Ledger, EHomeTileId.Catalogs];

const idsOf = (roles: ECompanyRole[], permissions = VIEW_ALL): THomeTileId[] =>
  getRoleHomeTiles(HOME_TILES_BY_ROLE, roles, permissions).map(({ id }) => id);

const tile = (id: THomeTileId): IHomeTile => ({ id, title: id, to: `/${id}` });

describe('getRoleHomeTiles', () => {
  it('gives Nhân sự the departments, then the employees (H01)', () => {
    expect(idsOf([ECompanyRole.Hr], [view(EAuditModule.Fin01Hr)])).toEqual(HR_TILES);
  });

  it('gives Xem báo cáo the accounting, then the catalogs (H04)', () => {
    expect(idsOf([ECompanyRole.ReportViewer])).toEqual(REPORT_VIEWER_TILES);
  });

  it.each([
    {
      name: 'only the catalogs without View of FIN-13 (E08)',
      modules: [EAuditModule.Fin02, EAuditModule.Fin03],
      ids: [EHomeTileId.Catalogs],
    },
    {
      name: 'the catalogs with View of FIN-03 alone (E09)',
      modules: [EAuditModule.Fin03, EAuditModule.Fin13],
      ids: REPORT_VIEWER_TILES,
    },
    {
      name: 'the catalogs with View of FIN-02 alone',
      modules: [EAuditModule.Fin02, EAuditModule.Fin13],
      ids: REPORT_VIEWER_TILES,
    },
    {
      name: 'no catalogs without View of both (E10)',
      modules: [EAuditModule.Fin13],
      ids: [EHomeTileId.Ledger],
    },
  ])('gives Xem báo cáo $name', ({ modules, ids }) => {
    expect(idsOf([ECompanyRole.ReportViewer], modules.map(view))).toEqual(ids);
  });

  it('gives Quản trị the users, then the companies, whatever else they may view (H06)', () => {
    expect(idsOf([ECompanyRole.CompanyAdmin])).toEqual(ADMIN_TILES);
  });

  it('gives Quản trị no tile without View of FIN-01', () => {
    expect(idsOf([ECompanyRole.CompanyAdmin], [view(EAuditModule.Fin01Hr)])).toEqual([]);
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
    'gives %s no tile, whatever they may view (E04, E05, E11, E19)',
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

  it('carries no icon over from the overview or the menu: the home page draws none', () => {
    const tiles = Object.values(HOME_TILES_BY_ROLE).flat();

    expect(tiles.filter((each) => 'icon' in each)).toEqual([]);
  });
});

describe('sortHomeTiles', () => {
  it('puts the tiles in the common order, wherever they come from (E06)', () => {
    const tiles = [
      EHomeTileId.PendingApprovals,
      ...HR_TILES.toReversed(),
      ...ADMIN_TILES.toReversed(),
      ...REPORT_VIEWER_TILES.toReversed(),
      ...ACCOUNTING_TILES.toReversed(),
    ];

    expect(sortHomeTiles(tiles.map(tile)).map(({ id }) => id)).toEqual([
      EHomeTileId.Ledger,
      ...ACCOUNTING_TILES,
      EHomeTileId.Catalogs,
      ...ADMIN_TILES,
      ...HR_TILES,
      EHomeTileId.PendingApprovals,
    ]);
  });

  it('leaves out the tile of a source that has nothing to show (E06)', () => {
    expect(sortHomeTiles([null, tile(EHomeTileId.Employees)])).toEqual([
      tile(EHomeTileId.Employees),
    ]);
  });
});
