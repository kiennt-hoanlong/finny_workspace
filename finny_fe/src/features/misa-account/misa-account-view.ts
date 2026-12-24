import { ECatalogStatus, MISA_ACCOUNT_PAGE_SIZE } from '@finny/shared';

import type { IAccountView, IMisaAccount } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

import type { TMisaAccountColumn, TSortDirection } from './config';

/** The number at the head of the page: over the whole lookup, whatever the filter (issue #68). */
export const countMissing = (rows: readonly IMisaAccount[]): number =>
  rows.filter(({ finnyAccount }) => finnyAccount === null).length;

/** Codes compare as text, as the chart orders them: 111, 1111, 112. */
const COLLATOR = new Intl.Collator('vi', { sensitivity: 'base' });

const byCode = (a: IMisaAccount, b: IMisaAccount): number => COLLATOR.compare(a.code, b.code);

/** The text a column sorts by; a moment is ISO, so it sorts as text. */
const SORT_VALUES: Record<TMisaAccountColumn, (row: IMisaAccount) => string> = {
  code: ({ code }) => code,
  name: ({ name }) => name,
  finnyCode: ({ finnyAccount }) => finnyAccount?.code ?? '',
  finnyName: ({ finnyAccount }) => finnyAccount?.name ?? '',
  editedBy: ({ editedBy }) => editedBy?.name ?? '',
  editedAt: ({ editedAt }) => editedAt ?? '',
};

/**
 * By the column pressed, ties by code (2.3 dòng 7). Without one, the rows without a Finny account
 * first, each part by code (bước 1).
 */
export const sortMisaAccounts = (
  rows: readonly IMisaAccount[],
  column: TMisaAccountColumn | null,
  direction: TSortDirection,
): IMisaAccount[] => {
  if (column === null) {
    const rankOf = ({ finnyAccount }: IMisaAccount): number => (finnyAccount === null ? 0 : 1);
    return [...rows].sort((a, b) => rankOf(a) - rankOf(b) || byCode(a, b));
  }
  const sign = direction === 'asc' ? 1 : -1;
  const valueOf = SORT_VALUES[column];
  return [...rows].sort((a, b) => sign * COLLATOR.compare(valueOf(a), valueOf(b)) || byCode(a, b));
};

/** The rows of one page, the first page being 1. */
export const getMisaAccountPage = (rows: readonly IMisaAccount[], page: number): IMisaAccount[] =>
  rows.slice((page - 1) * MISA_ACCOUNT_PAGE_SIZE, page * MISA_ACCOUNT_PAGE_SIZE);

/** The page asked for, kept between the first and the last; without one, that of the selected row. */
export const resolveMisaAccountPage = (
  askedPage: number | null,
  sortedRows: readonly IMisaAccount[],
  selectedId: string | null,
): number => {
  if (askedPage !== null) {
    const lastPage = Math.max(1, Math.ceil(sortedRows.length / MISA_ACCOUNT_PAGE_SIZE));
    return Math.min(Math.max(1, askedPage), lastPage);
  }
  const place = sortedRows.findIndex(({ id }) => id === selectedId);
  return place < 0 ? 1 : Math.floor(place / MISA_ACCOUNT_PAGE_SIZE) + 1;
};

/**
 * Bước 4, issue #67: the row selected once one is saved, from the rows shown before and after. The
 * row itself while it still shows; else the nearest that was below it, or above, and still shows:
 * others may have changed rows meanwhile.
 */
export const findRowAfterEdit = (
  before: readonly IMisaAccount[],
  after: readonly IMisaAccount[],
  editedId: string,
): string | null => {
  const shownIds = new Set(after.map(({ id }) => id));
  if (shownIds.has(editedId)) return editedId;
  const place = before.findIndex(({ id }) => id === editedId);
  const isShown = ({ id }: IMisaAccount): boolean => shownIds.has(id);
  const next = before.slice(place + 1).find(isShown);
  return (next ?? before.slice(0, Math.max(place, 0)).findLast(isShown))?.id ?? null;
};

/** Bước 3 (QT-30 a, issue #64): the shared accounts in use an entry may be posted to here. */
export const getFinnyAccountChoices = (accounts: readonly IAccountView[]): ILookupOption[] =>
  accounts
    .filter(
      ({ isOwn, isPostable, postingLocked, status }) =>
        !isOwn && isPostable && !postingLocked && status === ECatalogStatus.Active,
    )
    .map(({ id, code, name }) => ({ value: id, code, name }));
