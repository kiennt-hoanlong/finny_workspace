import {
  COST_ELEMENT_ACCOUNT_CODES,
  ECatalogStatus,
  EExpenseItemStatus,
  foldSearchText,
  PROJECT_COST_GROUP_CODE,
  PROJECT_COST_ITEM_CODE,
} from '@finny/shared';

import { ALL_CHOICE } from './config';

import type { ECostElement, EExpenseNature, IAccountView, IExpenseItem } from '@finny/shared';

import type { TTreeNodeKind } from '@mindra-ui';

import type { TDeductibleChoice } from './config';

/** The filters of the tree (4.8 bước 1). */
export interface IExpenseFilter {
  search: string;
  status: EExpenseItemStatus | typeof ALL_CHOICE;
  nature: EExpenseNature | typeof ALL_CHOICE;
  deductible: TDeductibleChoice;
}

/** Bước 1: by default the items in use and not yet activated; stopped ones need the filter. */
export const DEFAULT_EXPENSE_FILTER: IExpenseFilter = {
  search: '',
  status: ALL_CHOICE,
  nature: ALL_CHOICE,
  deductible: 'all',
};

/** A row of the tree; `isContext` marks a group shown only because an item under it matches. */
export interface IExpenseTreeRow {
  item: IExpenseItem;
  isContext: boolean;
}

/** A row on screen: `kind` says whether it opens, closes or has nothing under it. */
export interface IExpenseTreeLine extends IExpenseTreeRow {
  kind: TTreeNodeKind;
}

/** The rows on screen: the items under a closed group are left out (Figma 1476:318473). */
export const getExpenseTreeLines = (
  rows: readonly IExpenseTreeRow[],
  closedIds: ReadonlySet<string>,
): IExpenseTreeLine[] => {
  const parentIds = new Set(rows.map(({ item }) => item.parentId));
  return rows
    .filter(({ item }) => item.parentId === null || !closedIds.has(item.parentId))
    .map((row) => {
      if (!parentIds.has(row.item.id)) return { ...row, kind: 'leaf' };
      return { ...row, kind: closedIds.has(row.item.id) ? 'collapsed' : 'expanded' };
    });
};

const matchesStatus = (item: IExpenseItem, status: IExpenseFilter['status']): boolean =>
  status === ALL_CHOICE ? item.status !== EExpenseItemStatus.Inactive : item.status === status;

const matches = (item: IExpenseItem, filter: IExpenseFilter, search: string): boolean =>
  matchesStatus(item, filter.status) &&
  (filter.nature === ALL_CHOICE || item.nature === filter.nature) &&
  (filter.deductible === 'all' || item.isDeductible === (filter.deductible === 'yes')) &&
  (search === '' || foldSearchText(`${item.code} ${item.name}`).includes(search));

const byCode = (a: IExpenseItem, b: IExpenseItem): number => a.code.localeCompare(b.code);

/** 4.8 bước 1: the group CP is always first, the other groups follow by code. */
const byGroupPlace = (a: IExpenseItem, b: IExpenseItem): number =>
  Number(b.code === PROJECT_COST_GROUP_CODE) - Number(a.code === PROJECT_COST_GROUP_CODE) ||
  byCode(a, b);

/**
 * 4.8 bước 1: CP, then the other groups by code, each followed by its items by code. An item that matches brings its
 * group along, as 4.1 bước 3 keeps the levels above (E12, H18).
 */
export const composeExpenseTree = (
  items: readonly IExpenseItem[],
  filter: IExpenseFilter,
): IExpenseTreeRow[] => {
  const search = foldSearchText(filter.search);
  const groups = items.filter((item) => item.parentId === null).sort(byGroupPlace);
  return groups.flatMap((group) => {
    const children = items
      .filter((item) => item.parentId === group.id && matches(item, filter, search))
      .sort(byCode);
    const isGroupMatch = matches(group, filter, search);
    if (!isGroupMatch && children.length === 0) return [];
    return [
      { item: group, isContext: !isGroupMatch },
      ...children.map((item) => ({ item, isContext: false })),
    ];
  });
};

/** What was just done to an item, with the item as it is now, or as it was when deleted. */
export interface IExpenseItemChange {
  kind: 'saved' | 'status' | 'deleted';
  item: IExpenseItem;
}

/** Where the tree goes after a change: its status filter and the selected row. */
export interface IExpensePlace {
  status: IExpenseFilter['status'];
  selected: string | null;
}

/** QT-93 b: the group of a deleted item, or the row below when the tree no longer has that one. */
const getRowAfterDelete = (
  items: readonly IExpenseItem[],
  filter: IExpenseFilter,
  deleted: IExpenseItem,
): string | null => {
  // `items` may still hold the deleted one.
  const rest = items.filter(({ id }) => id !== deleted.id);
  const rows = composeExpenseTree(rest, filter).map(({ item }) => item);
  const group = rest.find(({ id }) => id === deleted.parentId) ?? deleted;
  if (rows.some(({ id }) => id === group.id)) return group.id;
  return rows.find((row) => row.parentId === null && byGroupPlace(row, group) > 0)?.id ?? null;
};

/**
 * QT-93 a, b: the row just changed is selected. When the tree no longer has it
 * because of its status, the filter moves to that status: a stopped item may be edited from its own
 * page. A group still shown for the items under it changes nothing.
 */
export const composeExpensePlace = (
  items: readonly IExpenseItem[],
  filter: IExpenseFilter,
  { kind, item }: IExpenseItemChange,
): IExpensePlace => {
  if (kind === 'deleted') {
    return { status: filter.status, selected: getRowAfterDelete(items, filter, item) };
  }
  const changed = [...items.filter(({ id }) => id !== item.id), item];
  const isShown = composeExpenseTree(changed, filter).some((row) => row.item.id === item.id);
  const isHidden = !isShown && !matchesStatus(item, filter.status);
  return { status: isHidden ? item.status : filter.status, selected: item.id };
};

/** 4.8 bước 3: the account a cost element suggests. */
export const getSuggestedCostAccount = (element: ECostElement): string =>
  COST_ELEMENT_ACCOUNT_CODES[element];

/** QT-38 d: "Chi phí cho dự án" has no "Sửa", "Ngừng dùng", "Xóa". */
export const isProjectCostItem = (item: Pick<IExpenseItem, 'code' | 'isSystem'>): boolean =>
  item.isSystem && item.code === PROJECT_COST_ITEM_CODE;

/** QT-41 b, d: a group, an item not deductible and the ones Finny loads need no document. */
export const needsRequiredDocument = (
  item: Pick<IExpenseItem, 'level' | 'isDeductible' | 'isSystem'>,
): boolean => item.level === 2 && item.isDeductible && !item.isSystem;

/** A choice of "Tài khoản chi phí gợi ý": a shared account (QT-04), by code. */
export interface IAccountChoice {
  id: string;
  code: string;
  name: string;
}

/**
 * QT-04, QT-02 b: an expense item suggests an active shared account, never one of a company. The
 * account the item already has stays a choice, stopped or not, so an edit does not drop it.
 */
export const getSharedAccountChoices = (
  accounts: readonly Pick<IAccountView, 'id' | 'code' | 'name' | 'isOwn' | 'status'>[],
  kept: IAccountChoice | null = null,
): IAccountChoice[] => {
  const choices = accounts
    .filter((account) => !account.isOwn && account.status === ECatalogStatus.Active)
    .map(({ id, code, name }) => ({ id, code, name }));
  const withKept = kept && !choices.some(({ id }) => id === kept.id) ? [...choices, kept] : choices;
  return withKept.sort((a, b) => a.code.localeCompare(b.code));
};

/**
 * Bảng 4.8a dòng 3: the groups an item may go under, not stopped (QT-93 g), and not itself. The
 * group the item is in stays a choice even when stopped.
 */
export const getParentChoices = (
  items: readonly IExpenseItem[],
  selfId: string | null,
  keptParentId: string | null = null,
): IExpenseItem[] =>
  items
    .filter(
      (item) =>
        item.parentId === null &&
        item.id !== selfId &&
        (item.status !== EExpenseItemStatus.Inactive || item.id === keptParentId),
    )
    .sort((a, b) => a.code.localeCompare(b.code));

/** A value read from a select, kept only when it is one of `choices`. */
export const pickChoice = <TChoice extends string>(
  choices: readonly TChoice[],
  value: string,
  fallback: TChoice,
): TChoice => choices.find((choice) => choice === value) ?? fallback;

/** Bảng 4.8b dòng 3: a new document goes last, after the highest order on the form. */
export const getNextDocumentOrder = (documents: readonly { sortOrder: number | null }[]): number =>
  Math.max(0, ...documents.map(({ sortOrder }) => sortOrder ?? 0)) + 1;

/** What a button of an item asks for. */
export type TExpenseItemAction = 'edit' | 'activate' | 'deactivate' | 'reactivate' | 'delete';

/** Each button shows with its cell of FIN-02 at an active company (QT-63 a, FIN-01 QT-16.2). */
export interface IExpenseItemPermissions {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canExport: boolean;
}

/**
 * The actions of one item (4.8, 4.9), in the order of Figma: "Sửa", the change of its status,
 * "Xóa". "Chi phí cho dự án" has none (QT-38 d); the items Finny loads are never deleted
 * (issue #41).
 */
export const getItemActions = (
  item: IExpenseItem,
  { canUpdate, canDelete }: IExpenseItemPermissions,
): TExpenseItemAction[] => {
  if (isProjectCostItem(item)) return [];
  const { NotActivated, Active, Inactive } = EExpenseItemStatus;
  const actions: TExpenseItemAction[] = [];
  if (canUpdate) actions.push('edit');
  if (canUpdate && item.status === NotActivated) actions.push('activate');
  if (canDelete && item.status === Active) actions.push('deactivate');
  if (canDelete && item.status === Inactive) actions.push('reactivate');
  if (canDelete && !item.isSystem) actions.push('delete');
  return actions;
};

/**
 * The actions a row names (Figma 752:28910): a stopped item only "Dùng lại", a used one no "Xóa".
 * The menu of the row holds all of them.
 */
export const getNamedActions = (
  item: IExpenseItem,
  actions: readonly TExpenseItemAction[],
): TExpenseItemAction[] => {
  if (actions.includes('reactivate')) return ['reactivate'];
  return actions.filter((action) => action !== 'delete' || !item.isUsed);
};

/** "Kích hoạt" and "Dùng lại" act at once: off while one of them runs (QT-93 e). */
export const isStatusAction = (action: TExpenseItemAction): boolean =>
  action === 'activate' || action === 'reactivate';

/** The first sentence of a refusal is its title, the rest goes under it (Figma 673:155243). */
export const splitRefusal = (text: string): { title: string; description: string | undefined } => {
  const end = text.indexOf('. ');
  return end < 0
    ? { title: text, description: undefined }
    : { title: text.slice(0, end), description: text.slice(end + 2) };
};
