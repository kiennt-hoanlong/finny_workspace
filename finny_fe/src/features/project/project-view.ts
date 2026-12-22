import { ECatalogStatus, EExpenseItemStatus, EProjectStatus, foldSearchText } from '@finny/shared';

import { ALL_CHOICE, PROJECT_PAGE_SIZE } from './config';

import type { IProject, IProjectCostType, IProjectCustomer, IProjectSubItem } from '@finny/shared';

import type { TProjectSortKey, TSortDirection } from './config';
import type { TProjectStatusFilter } from './search-params';

/** The filters over the list (UC 4.15 bước 1). */
export interface IProjectFilter {
  search: string;
  status: TProjectStatusFilter;
  /** The id of a customer, or `ALL_CHOICE`. */
  customer: string;
}

/** Each button shows with its cell of FIN-02 at an active company (QT-63, FIN-01 QT-16.2). */
export interface IProjectPermissions {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

export type TProjectAction = 'edit' | 'close' | 'reactivate' | 'delete';

export type TSubItemAction = 'edit' | 'deactivate' | 'reactivate' | 'delete';

const COLLATOR = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

/** Status and customer as chosen, then the code or the name, without diacritics. */
export const filterProjects = (rows: readonly IProject[], filter: IProjectFilter): IProject[] => {
  const search = foldSearchText(filter.search);
  return rows.filter(
    (project) =>
      (filter.status === ALL_CHOICE || project.status === filter.status) &&
      (filter.customer === ALL_CHOICE || project.customer?.id === filter.customer) &&
      foldSearchText(`${project.code} ${project.name}`).includes(search),
  );
};

/** The choices of the "Khách hàng" filter: each customer of the projects once, by name. */
export const getCustomerChoices = (rows: readonly IProject[]): IProjectCustomer[] => {
  const byId = new Map<string, IProjectCustomer>();
  rows.forEach(({ customer }) => {
    if (customer) byId.set(customer.id, customer);
  });
  return [...byId.values()].sort((a, b) => COLLATOR.compare(a.name, b.name));
};

/** The text a column sorts by; dates are ISO, so they sort as text. */
const SORT_VALUES: Record<TProjectSortKey, (project: IProject) => string> = {
  code: ({ code }) => code,
  name: ({ name }) => name,
  customer: ({ customer }) => customer?.name ?? '',
  manager: ({ manager }) => manager?.fullName ?? '',
  startDate: ({ startDate }) => startDate ?? '',
  endDate: ({ endDate }) => endDate ?? '',
  status: ({ status }) => status,
};

/** By the column pressed, ties by code (2.3 dòng 7); by default the newest start first. */
export const sortProjects = (
  rows: readonly IProject[],
  key: TProjectSortKey,
  direction: TSortDirection,
): IProject[] => {
  const sign = direction === 'asc' ? 1 : -1;
  const valueOf = SORT_VALUES[key];
  return [...rows].sort(
    (a, b) => sign * COLLATOR.compare(valueOf(a), valueOf(b)) || COLLATOR.compare(a.code, b.code),
  );
};

const clampPage = (page: number, total: number): number =>
  Math.min(Math.max(1, page), Math.max(1, Math.ceil(total / PROJECT_PAGE_SIZE)));

/** The rows of one page, the first page being 1. */
export const getProjectPage = (rows: readonly IProject[], page: number): IProject[] =>
  rows.slice((page - 1) * PROJECT_PAGE_SIZE, page * PROJECT_PAGE_SIZE);

/** QT-93 a: without a page, the list opens on the page of the selected row. */
export const resolveProjectPage = (
  askedPage: number | null,
  sortedRows: readonly IProject[],
  selectedId: string | null,
): number => {
  if (askedPage !== null) return clampPage(askedPage, sortedRows.length);
  const place = sortedRows.findIndex(({ id }) => id === selectedId);
  return place < 0 ? 1 : Math.floor(place / PROJECT_PAGE_SIZE) + 1;
};

/** QT-93 b: the row above the deleted one, the one below when it was first, else none. */
export const getRowAfterRemoval = (
  rows: readonly { id: string }[],
  removedId: string,
): string | null => {
  const place = rows.findIndex(({ id }) => id === removedId);
  if (place < 0) return null;
  return rows[place - 1]?.id ?? rows[place + 1]?.id ?? null;
};

/** QT-93 a: a row whose new status the filter would hide takes the filter with it. */
export const getStatusFilterAfter = (
  filter: TProjectStatusFilter,
  changedTo: EProjectStatus | undefined,
): TProjectStatusFilter => (changedTo === undefined || filter === ALL_CHOICE ? filter : changedTo);

/** Bước 4, 5: "Xóa" only on a project not used yet (QT-58 b); a late 5a opens its dialog. */
export const getProjectActions = (
  project: IProject,
  { canUpdate, canDelete }: IProjectPermissions,
): TProjectAction[] => {
  const isInProgress = project.status === EProjectStatus.InProgress;
  return [
    ...(canUpdate ? (['edit'] as const) : []),
    ...(canDelete && isInProgress ? (['close'] as const) : []),
    ...(canDelete && !isInProgress ? (['reactivate'] as const) : []),
    ...(canDelete && !project.isUsed ? (['delete'] as const) : []),
  ];
};

/** Hạng mục con 1c, 1d: only a project in progress with a customer takes a sub item. */
export const canAddSubItem = (project: IProject, canCreate: boolean): boolean =>
  canCreate && project.status === EProjectStatus.InProgress && project.customer !== null;

const getSubItemStatusAction = (
  subItem: IProjectSubItem,
  isProjectClosed: boolean,
): TSubItemAction | null => {
  if (subItem.status === ECatalogStatus.Inactive) return isProjectClosed ? null : 'reactivate';
  return subItem.isUsed ? 'deactivate' : 'delete';
};

/**
 * Luồng khai hạng mục con bước 2 to 4: a used sub item is stopped, an unused one deleted, a
 * stopped one restarted unless the project is closed. "Sửa" stays in every state, except in a
 * project that lost its customer, where the save is refused (1d).
 */
export const getSubItemActions = (
  subItem: IProjectSubItem,
  project: IProject,
  { canUpdate, canDelete }: IProjectPermissions,
): TSubItemAction[] => {
  const isClosed = project.status === EProjectStatus.Closed;
  const canEdit = canUpdate && (isClosed || project.customer !== null);
  const statusAction = canDelete ? getSubItemStatusAction(subItem, isClosed) : null;
  return [...(canEdit ? (['edit'] as const) : []), ...(statusAction ? [statusAction] : [])];
};

/** Bước 1g: the cost type went out of use after it was chosen. */
export const isCostTypeStopped = (costType: IProjectCostType): boolean =>
  costType.status !== EExpenseItemStatus.Active;

/** The choices of a select, with the value the record already holds even if no longer offered. */
export const withKept = <TChoice extends { id: string }>(
  choices: readonly TChoice[],
  kept: TChoice | null,
): TChoice[] =>
  kept === null || choices.some(({ id }) => id === kept.id) ? [...choices] : [...choices, kept];
