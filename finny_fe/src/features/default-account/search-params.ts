import {
  ECatalogStatus,
  ECatalogStatusFilter,
  EDefaultAccountScope,
  ENTRY_LINE_ROLES,
} from '@finny/shared';
import { parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_DEFAULT_ACCOUNT_PARAM } from './config';

import type { IDefaultAccountListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** A filter left at its default: every value. */
export const DEFAULT_ACCOUNT_FILTER_ALL = 'all';

export const DEFAULT_ACCOUNT_SCOPE_FILTERS = [
  DEFAULT_ACCOUNT_FILTER_ALL,
  ...Object.values(EDefaultAccountScope),
] as const;

export const DEFAULT_ACCOUNT_LINE_ROLE_FILTERS = [
  DEFAULT_ACCOUNT_FILTER_ALL,
  ...ENTRY_LINE_ROLES,
] as const;

export const DEFAULT_ACCOUNT_STATUS_FILTERS = Object.values(ECatalogStatusFilter);

/** URL state of the list: scope, voucher type, line role, status (Đang dùng) and the row selected. */
export const defaultAccountPageSearchParams = {
  scope: parseAsStringLiteral(DEFAULT_ACCOUNT_SCOPE_FILTERS).withDefault(
    DEFAULT_ACCOUNT_FILTER_ALL,
  ),
  voucherType: parseAsString.withDefault(DEFAULT_ACCOUNT_FILTER_ALL),
  lineRole: parseAsStringLiteral(DEFAULT_ACCOUNT_LINE_ROLE_FILTERS).withDefault(
    DEFAULT_ACCOUNT_FILTER_ALL,
  ),
  status: parseAsStringLiteral(DEFAULT_ACCOUNT_STATUS_FILTERS).withDefault(ECatalogStatus.Active),
  [SELECTED_DEFAULT_ACCOUNT_PARAM]: parseAsString,
};

export type TDefaultAccountPageParams = inferParserType<typeof defaultAccountPageSearchParams>;

export type TDefaultAccountFilters = Omit<
  TDefaultAccountPageParams,
  typeof SELECTED_DEFAULT_ACCOUNT_PARAM
>;

/** The query of the API for what the page shows; the filters left at "Tất cả" are left out. */
export const toDefaultAccountQuery = ({
  scope,
  voucherType,
  lineRole,
  status,
}: TDefaultAccountFilters): IDefaultAccountListQuery => ({
  ...(scope === DEFAULT_ACCOUNT_FILTER_ALL ? {} : { scope }),
  ...(voucherType === DEFAULT_ACCOUNT_FILTER_ALL ? {} : { voucherTypeId: voucherType }),
  ...(lineRole === DEFAULT_ACCOUNT_FILTER_ALL ? {} : { lineRole }),
  status,
});
