import { ECompanyRole } from '@finny/shared';

import { CATALOGS_MODULE, LEDGER_MODULE } from './navigation';
import { COMPANIES_TILE, DEPARTMENTS_TILE, EMPLOYEES_TILE, USERS_TILE } from './system-tiles';

import type { EAuditModule } from '@finny/shared';

import type { ISidebarModule } from './navigation';
import type { ISystemTile } from './system-tiles';

/** The tiles of the home page (FIN-01 UC 4.1 bước 6). */
export const EHomeTileId = {
  Ledger: 'ledger',
  /** Handed in with its figure by the feature of the books, as the next three. */
  Drafts: 'drafts',
  Reconciliation: 'reconciliation',
  PayrollImports: 'payrollImports',
  EntryImports: 'entryImports',
  Catalogs: 'catalogs',
  Users: 'users',
  Companies: 'companies',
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

/** A tile a role gives: the screen it leads to, in the words the app already has for it. */
export interface IRoleHomeTile {
  id: THomeTileId;
  /** Keys in the `common` namespace. A tile may have a name only (BA, issue #123). */
  titleKey: ISystemTile['titleKey'] | ISidebarModule['labelKey'];
  descriptionKey?: ISystemTile['descriptionKey'];
  /** The tile shows to a user who may View any of these permission modules. */
  viewModules: readonly EAuditModule[];
  /** A tile without it is not shown: its screen does not exist yet. */
  path?: string;
}

/** The way to a screen of the "Hệ thống" overview, with its name and description there. */
const systemTile = (
  id: THomeTileId,
  { titleKey, descriptionKey, viewModule, path }: ISystemTile,
): IRoleHomeTile => ({ id, titleKey, descriptionKey, viewModules: [viewModule], path });

/** The way to a module of the side menu, by its name alone. */
const moduleTile = (
  id: THomeTileId,
  {
    labelKey,
    viewModules,
    path,
  }: Required<Pick<ISidebarModule, 'labelKey' | 'viewModules' | 'path'>>,
): IRoleHomeTile => ({ id, titleKey: labelKey, viewModules, path });

/** The order of the tiles, that of the menu, whatever roles the user holds (BA, issue #115). */
export const HOME_TILE_ORDER: readonly THomeTileId[] = [
  EHomeTileId.Ledger,
  EHomeTileId.Drafts,
  EHomeTileId.Reconciliation,
  EHomeTileId.PayrollImports,
  EHomeTileId.EntryImports,
  EHomeTileId.Catalogs,
  EHomeTileId.Users,
  EHomeTileId.Companies,
  EHomeTileId.Departments,
  EHomeTileId.Employees,
  EHomeTileId.PendingApprovals,
];

/** What each role finds on the home page. A role with no line here has no tile of its own. */
export const HOME_TILES_BY_ROLE: Partial<Record<ECompanyRole, readonly IRoleHomeTile[]>> = {
  [ECompanyRole.ReportViewer]: [
    moduleTile(EHomeTileId.Ledger, LEDGER_MODULE),
    moduleTile(EHomeTileId.Catalogs, CATALOGS_MODULE),
  ],
  [ECompanyRole.CompanyAdmin]: [
    systemTile(EHomeTileId.Users, USERS_TILE),
    systemTile(EHomeTileId.Companies, COMPANIES_TILE),
  ],
  [ECompanyRole.Hr]: [
    systemTile(EHomeTileId.Departments, DEPARTMENTS_TILE),
    systemTile(EHomeTileId.Employees, EMPLOYEES_TILE),
  ],
};
