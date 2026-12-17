import {
  ACCOUNT_TRACKING_FIELDS,
  ALWAYS_POSTABLE_ACCOUNT_CODE,
  ECatalogStatus,
  EManualControlLevel,
  foldSearchText,
  IAccountListFilter,
  IAccountView,
  MANUAL_CONTROL_LEVELS,
  TAccountTracking,
} from '@finny/shared';

interface IAccountNode {
  id: string;
  code: string;
  parentId: string | null;
  companyId: string | null;
}

/**
 * "Được hạch toán" at a company (QT-07): an account with a child seen there, shared or the
 * company's own and whatever its status, is not postable; 4111 always is (QT-64).
 */
export const composePostableIds = (
  accounts: readonly IAccountNode[],
  companyId: string,
): Set<string> => {
  const seen = accounts.filter((a) => a.companyId === null || a.companyId === companyId);
  const parents = new Set(seen.flatMap((a) => (a.parentId === null ? [] : [a.parentId])));
  return new Set(
    seen
      .filter((a) => a.code === ALWAYS_POSTABLE_ACCOUNT_CODE || !parents.has(a.id))
      .map((a) => a.id),
  );
};

/** QT-05 d: a child's code is its parent's code followed by at least one digit. */
export const hasParentCodePrefix = (code: string, parentCode: string): boolean =>
  code.length > parentCode.length && code.startsWith(parentCode);

/** QT-81: a child is never looser than its parent. */
export const isLooserControl = (
  level: EManualControlLevel,
  parentLevel: EManualControlLevel,
): boolean => MANUAL_CONTROL_LEVELS.indexOf(level) < MANUAL_CONTROL_LEVELS.indexOf(parentLevel);

/** QT-08: a dimension the parent tracks stays on in the child; the others are as asked. */
export const inheritTracking = (
  parent: TAccountTracking,
  asked: Partial<TAccountTracking>,
): TAccountTracking =>
  Object.fromEntries(
    ACCOUNT_TRACKING_FIELDS.map((field) => [field, parent[field] || asked[field] === true]),
  ) as TAccountTracking;

export type TFilterableAccount = Pick<
  IAccountView,
  | 'id'
  | 'parentId'
  | 'code'
  | 'name'
  | 'nameEn'
  | 'type'
  | 'status'
  | 'isPostable'
  | 'postingLocked'
  | 'isOwn'
>;

const meetsFilters = (account: TFilterableAccount, filter: IAccountListFilter): boolean =>
  account.status === (filter.status ?? ECatalogStatus.Active) &&
  (filter.type === undefined || account.type === filter.type) &&
  (filter.isPostable === undefined || account.isPostable === filter.isPostable) &&
  (filter.postingLocked === undefined || account.postingLocked === filter.postingLocked) &&
  (filter.ownOnly !== true || account.isOwn);

const matchesText = (account: TFilterableAccount, folded: string): boolean =>
  [account.code, account.name, account.nameEn ?? ''].some((text) =>
    foldSearchText(text).includes(folded),
  );

/**
 * The rows of the chart a filter shows, in the order given (UC 4.1 bước 1, 3, 4). A search also
 * keeps every parent of a row found, so its place in the tree shows.
 */
export const filterAccountTree = <T extends TFilterableAccount>(
  accounts: readonly T[],
  filter: IAccountListFilter,
): T[] => {
  const folded = foldSearchText(filter.q ?? '');
  const matched = new Set(
    accounts
      .filter((a) => meetsFilters(a, filter) && (folded === '' || matchesText(a, folded)))
      .map((a) => a.id),
  );
  if (folded !== '') {
    const parentOf = new Map(accounts.map((a) => [a.id, a.parentId]));
    [...matched].forEach((id) => {
      let parentId = parentOf.get(id) ?? null;
      while (parentId !== null && !matched.has(parentId)) {
        matched.add(parentId);
        parentId = parentOf.get(parentId) ?? null;
      }
    });
  }
  return accounts.filter((a) => matched.has(a.id));
};
