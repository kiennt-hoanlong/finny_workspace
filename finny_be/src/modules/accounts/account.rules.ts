import {
  ACCOUNT_TRACKING_FIELDS,
  ALWAYS_POSTABLE_ACCOUNT_CODE,
  EAccountPostingBlock,
  EAccountTermSplit,
  ECatalogStatus,
  ECatalogStatusFilter,
  EManualControlLevel,
  foldSearchText,
  IAccountListFilter,
  IAccountRaisePreview,
  IAccountView,
  isLooserControlLevel,
  TAccountTracking,
} from '@finny/shared';
import { collectSubtree } from '../../common/rules/tree';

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

export interface IPostingBlockCheck {
  /** "Được hạch toán" at the company: no child seen there, or 4111. */
  isPostable: boolean;
  status: ECatalogStatus;
  postingLocked: boolean;
}

/** Why no line may be written to an account (UC 4.2, exception 4a): the first reason that holds. */
export const findAccountPostingBlock = ({
  isPostable,
  status,
  postingLocked,
}: IPostingBlockCheck): EAccountPostingBlock | null => {
  if (!isPostable) {
    return EAccountPostingBlock.NotLeaf;
  }
  if (status !== ECatalogStatus.Active) {
    return EAccountPostingBlock.Inactive;
  }
  return postingLocked ? EAccountPostingBlock.PostingLocked : null;
};

/** QT-05 d: a child's code is its parent's code followed by at least one digit. */
export const hasParentCodePrefix = (code: string, parentCode: string): boolean =>
  code.length > parentCode.length && code.startsWith(parentCode);

interface IControlledAccount {
  id: string;
  code: string;
  parentId: string | null;
  manualControlLevel: EManualControlLevel;
}

/**
 * QT-81 c, issue #5: the accounts below `rootId`, at any company, that a new `level` of it raises,
 * those looser than it. One as strict or stricter keeps its own. By code.
 */
export const findRaisedChildren = <T extends IControlledAccount>(
  accounts: readonly T[],
  rootId: string,
  level: EManualControlLevel,
): T[] => {
  const below = collectSubtree(rootId, new Map(accounts.map((a) => [a.id, a.parentId])));
  return accounts
    .filter(
      (a) =>
        a.id !== rootId && below.has(a.id) && isLooserControlLevel(a.manualControlLevel, level),
    )
    .sort((a, b) => a.code.localeCompare(b.code));
};

/** QT-08: a dimension the parent tracks stays on in the child; the others are as asked. */
export const inheritTracking = (
  parent: TAccountTracking,
  asked: Partial<TAccountTracking>,
): TAccountTracking =>
  Object.fromEntries(
    ACCOUNT_TRACKING_FIELDS.map((field) => [field, parent[field] || asked[field] === true]),
  ) as TAccountTracking;

/** What the reports read of an account, on no screen: "Kỳ hạn" and the two beside it (Bảng 4.5). */
export type TReportAttributes = Pick<
  IAccountView,
  'termSplit' | 'balanceBySubAccount' | 'dueDateSource'
>;

/** UC 4.2 bước 2: a new account has those of its parent; without one, the values of the columns. */
export const inheritReportAttributes = (parent: TReportAttributes | null): TReportAttributes => ({
  termSplit: parent?.termSplit ?? EAccountTermSplit.None,
  balanceBySubAccount: parent?.balanceBySubAccount ?? false,
  dueDateSource: parent?.dueDateSource ?? null,
});

/**
 * Issue #14: what one reader is told of the accounts raised. A shared account, or an own account
 * of a company the reader sees, by code; the own accounts of the other companies, by count.
 */
export const splitRaisedCodes = (
  raised: readonly { code: string; companyId: string | null }[],
  visibleCompanyIds: ReadonlySet<string>,
): IAccountRaisePreview => {
  const isVisible = ({ companyId }: { companyId: string | null }): boolean =>
    companyId === null || visibleCompanyIds.has(companyId);
  return {
    codes: raised.filter(isVisible).map(({ code }) => code),
    otherCompanyCount: raised.filter((account) => !isVisible(account)).length,
  };
};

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

const meetsStatus = (
  status: ECatalogStatus,
  filter: ECatalogStatusFilter = ECatalogStatusFilter.Active,
): boolean => filter === ECatalogStatusFilter.All || status === filter;

const meetsFilters = (account: TFilterableAccount, filter: IAccountListFilter): boolean =>
  meetsStatus(account.status, filter.status) &&
  (filter.type === undefined || account.type === filter.type) &&
  (filter.isPostable === undefined || account.isPostable === filter.isPostable) &&
  (filter.postingLocked === undefined || account.postingLocked === filter.postingLocked) &&
  (filter.ownOnly !== true || account.isOwn);

const matchesText = (account: TFilterableAccount, folded: string): boolean =>
  [account.code, account.name, account.nameEn ?? ''].some((text) =>
    foldSearchText(text).includes(folded),
  );

/**
 * The rows of the chart a filter or a search shows, in the order given (UC 4.1 bước 1, 3, 4). Every
 * parent of a row found is kept too, so its place in the tree shows.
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
  const parentOf = new Map(accounts.map((a) => [a.id, a.parentId]));
  [...matched].forEach((id) => {
    let parentId = parentOf.get(id) ?? null;
    while (parentId !== null && !matched.has(parentId)) {
      matched.add(parentId);
      parentId = parentOf.get(parentId) ?? null;
    }
  });
  return accounts.filter((a) => matched.has(a.id));
};
