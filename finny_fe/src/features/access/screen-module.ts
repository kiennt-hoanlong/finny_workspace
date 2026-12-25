import { ADMIN_TABS, APP_PATHS, CATALOG_GROUPS, SIDEBAR_MODULES } from '@/constants';

import type { EAuditModule } from '@finny/shared';

interface IScreenEntry {
  /** The page at this path and every page under it, unless a longer entry holds one. */
  path: string;
  /** The module whose View cell the pages need; `null`: they need no cell. */
  module: EAuditModule | null;
}

/**
 * Pages under the path of a module that are open without its cell, to whoever a request waits for
 * (FIN-01 QT-44.7 f, FIN-03 Q21). No menu leads to them, so no navigation data says so.
 */
const PAGES_WITHOUT_CELL = [APP_PATHS.payrollApprovals, `${APP_PATHS.partners}/code-changes`];

/** The way to every page as the menus declare it; a page added to them is known here at once. */
const SCREENS: IScreenEntry[] = [
  // An overview that any of several cells opens stands for the first of them.
  ...SIDEBAR_MODULES.flatMap(({ path, viewModules = [] }) =>
    viewModules.slice(0, 1).map((module) => ({ path, module })),
  ),
  ...ADMIN_TABS.map(({ path, viewModule }) => ({ path, module: viewModule })),
  ...CATALOG_GROUPS.flatMap(({ entries }) =>
    entries.map(({ path, viewModule }) => ({ path, module: viewModule })),
  ),
  ...PAGES_WITHOUT_CELL.map((path) => ({ path, module: null })),
];

/** Whatever the case, as the router matches an address. */
const isUnder = (pathname: string, path: string): boolean =>
  `${pathname}/`.toLowerCase().startsWith(`${path}/`.toLowerCase());

/** The module whose View cell the page at `pathname` needs; `null` when it needs none. */
export const findScreenModule = (pathname: string): EAuditModule | null =>
  SCREENS.filter(({ path }) => isUnder(pathname, path)).reduce<IScreenEntry | null>(
    (closest, entry) => (closest && closest.path.length >= entry.path.length ? closest : entry),
    null,
  )?.module ?? null;
