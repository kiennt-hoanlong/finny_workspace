import { ECatalogStatus, ECatalogStatusFilter, EDefaultAccountScope } from '@finny/shared';

import { SELECTED_DEFAULT_ACCOUNT_PARAM } from './config';
import { DEFAULT_ACCOUNT_FILTER_ALL } from './search-params';

import type { IAccountView, IDefaultAccount } from '@finny/shared';

import type { TDefaultAccountFilters, TDefaultAccountPageParams } from './search-params';

export interface IDefaultAccountChoice {
  id: string;
  code: string;
  name: string;
}

/** Bảng 4.12 dòng 1: a row of a company, or shared by the group. */
export const getRowScope = ({ company }: Pick<IDefaultAccount, 'company'>): EDefaultAccountScope =>
  company === null ? EDefaultAccountScope.Shared : EDefaultAccountScope.Company;

/**
 * QT-04, QT-02 b: a shared row takes active shared accounts; the working company's own row also
 * takes its own accounts. The account the row has stays a choice once stopped.
 */
export const getAccountChoices = (
  accounts: readonly Pick<IAccountView, 'id' | 'code' | 'name' | 'isOwn' | 'status'>[],
  scope: EDefaultAccountScope,
  kept: IDefaultAccountChoice | null,
): IDefaultAccountChoice[] => {
  const choices = accounts
    .filter(
      (account) =>
        account.status === ECatalogStatus.Active &&
        (scope === EDefaultAccountScope.Company || !account.isOwn),
    )
    .map(({ id, code, name }) => ({ id, code, name }));
  // R37: the own account a row kept leaves with "Riêng"; only a stopped one is kept back.
  const isKeptAllowed =
    kept !== null &&
    !choices.some(({ id }) => id === kept.id) &&
    !accounts.some(
      ({ id, isOwn }) => id === kept.id && isOwn && scope === EDefaultAccountScope.Shared,
    );
  const withKept = isKeptAllowed ? [...choices, kept] : choices;
  return withKept.sort((a, b) => a.code.localeCompare(b.code));
};

type TFilterPatch = Partial<TDefaultAccountPageParams>;

/**
 * QT-93 a: after a write the row is selected and stays in sight. A filter it no longer matches
 * opens ("Tất cả"); the status filter moves to the status the row has, "Tất cả" stays.
 */
export const getFiltersShowing = (
  row: IDefaultAccount,
  { scope, voucherType, lineRole, status }: TDefaultAccountFilters,
): TFilterPatch => {
  const all = DEFAULT_ACCOUNT_FILTER_ALL;
  return {
    ...(scope !== all && scope !== getRowScope(row) ? { scope: all } : {}),
    ...(voucherType !== all && voucherType !== row.voucherType?.id ? { voucherType: all } : {}),
    ...(lineRole !== all && lineRole !== row.lineRole ? { lineRole: all } : {}),
    ...(status !== ECatalogStatusFilter.All && status !== row.status ? { status: row.status } : {}),
    [SELECTED_DEFAULT_ACCOUNT_PARAM]: row.id,
  };
};
