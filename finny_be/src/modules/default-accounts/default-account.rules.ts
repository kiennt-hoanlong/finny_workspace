import {
  EApiErrorCode,
  ECatalogStatus,
  ECatalogStatusFilter,
  EDefaultAccountScope,
  EEntryLineRole,
  ENTRY_LINE_ROLES,
  IDefaultAccountInput,
  IDefaultAccountListQuery,
} from '@finny/shared';

/** A refused change of a default account, with what its message names. */
export interface IDefaultAccountConflict {
  code: EApiErrorCode;
  mentions: string[];
}

const conflict = (code: EApiErrorCode, mentions: string[] = []): IDefaultAccountConflict => ({
  code,
  mentions,
});

/** 3b: the first empty required field, in the order of the form. */
export const findMissingField = (
  input: Pick<IDefaultAccountInput, 'lineRole' | 'side' | 'accountId'>,
): IDefaultAccountConflict | null => {
  const missing = (['lineRole', 'side', 'accountId'] as const).find(
    (field) => input[field] === null,
  );
  return missing ? conflict(EApiErrorCode.DefaultAccountFieldRequired, [missing]) : null;
};

export interface IAccountFacts {
  code: string;
  /** `null`: shared by the group. */
  companyId: string | null;
  isActive: boolean;
  /** The row has it already: an account stopped since stays (QT-02 b). */
  isKept: boolean;
}

/**
 * QT-04: a shared row takes shared accounts only; a company's own row also takes the accounts of
 * that company. QT-02 b: a stopped account is not chosen anew.
 */
export const findAccountConflict = (
  scope: EDefaultAccountScope,
  workingCompanyId: string,
  account: IAccountFacts,
): IDefaultAccountConflict | null => {
  const isScopeAllowed =
    account.companyId === null ||
    (scope === EDefaultAccountScope.Company && account.companyId === workingCompanyId);
  return isScopeAllowed && (account.isActive || account.isKept)
    ? null
    : conflict(EApiErrorCode.DefaultAccountAccountNotAllowed, [account.code]);
};

/** QT-02 b: a voucher type chosen anew is in use. */
export const findVoucherTypeConflict = (
  voucherType: { code: string; isActive: boolean; isKept: boolean } | null,
): IDefaultAccountConflict | null =>
  voucherType && !voucherType.isActive && !voucherType.isKept
    ? conflict(EApiErrorCode.DefaultAccountVoucherTypeNotActive, [voucherType.code])
    : null;

/** QT-93 e: a command that finds the row already moved names the status it has. */
export const findStatusConflict = (
  status: ECatalogStatus,
  from: ECatalogStatus,
): IDefaultAccountConflict | null =>
  status === from ? null : conflict(EApiErrorCode.DefaultAccountStatusChanged, [status]);

export interface IDefaultAccountOrderFacts {
  companyId: string | null;
  voucherTypeCode: string | null;
  lineRole: EEntryLineRole;
}

const ROLE_ORDER = new Map(ENTRY_LINE_ROLES.map((role, index) => [role, index]));

const compareVoucherTypes = (left: string | null, right: string | null): number => {
  if (left === right) {
    return 0;
  }
  if (left === null || right === null) {
    return left === null ? 1 : -1;
  }
  return left.localeCompare(right);
};

/**
 * 4.12 bước 1: the working company's rows, then the shared ones; in each, by voucher type (a row
 * for any type last), then by line role in the order of Bảng 4.12.
 */
export const compareDefaultAccounts = (
  left: IDefaultAccountOrderFacts,
  right: IDefaultAccountOrderFacts,
): number =>
  Number(left.companyId === null) - Number(right.companyId === null) ||
  compareVoucherTypes(left.voucherTypeCode, right.voucherTypeCode) ||
  (ROLE_ORDER.get(left.lineRole) ?? 0) - (ROLE_ORDER.get(right.lineRole) ?? 0);

export interface IDefaultAccountMatchFacts {
  companyId: string | null;
  voucherTypeId: string | null;
  lineRole: EEntryLineRole;
  status: ECatalogStatus;
}

const scopeOf = (companyId: string | null): EDefaultAccountScope =>
  companyId === null ? EDefaultAccountScope.Shared : EDefaultAccountScope.Company;

/** 4.12 bước 1: Đang dùng by default, the other filters Tất cả. */
export const matchesDefaultAccountQuery = (
  row: IDefaultAccountMatchFacts,
  query: IDefaultAccountListQuery,
): boolean => {
  const status = query.status ?? ECatalogStatusFilter.Active;
  return (
    (status === ECatalogStatusFilter.All || row.status === status) &&
    (query.scope === undefined || scopeOf(row.companyId) === query.scope) &&
    (query.voucherTypeId === undefined || row.voucherTypeId === query.voucherTypeId) &&
    (query.lineRole === undefined || row.lineRole === query.lineRole)
  );
};
