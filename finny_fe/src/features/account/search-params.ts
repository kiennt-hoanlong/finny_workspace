import { EAccountType, ECatalogStatusFilter } from '@finny/shared';
import { parseAsBoolean, parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_ACCOUNT_PARAM } from './config';

import type { IAccountListFilter } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** Filter value that keeps every value of its field. */
export const ACCOUNT_FILTER_ALL = 'all';

export const ACCOUNT_TYPE_FILTERS = [ACCOUNT_FILTER_ALL, ...Object.values(EAccountType)] as const;

export const ACCOUNT_FLAG_FILTERS = [ACCOUNT_FILTER_ALL, 'yes', 'no'] as const;

export type TAccountFlagFilter = (typeof ACCOUNT_FLAG_FILTERS)[number];

/** URL state of the chart: search, filters and the account whose detail is open. */
export const accountPageSearchParams = {
  q: parseAsString.withDefault(''),
  type: parseAsStringLiteral(ACCOUNT_TYPE_FILTERS).withDefault(ACCOUNT_FILTER_ALL),
  status: parseAsStringLiteral(Object.values(ECatalogStatusFilter)).withDefault(
    ECatalogStatusFilter.Active,
  ),
  isPostable: parseAsStringLiteral(ACCOUNT_FLAG_FILTERS).withDefault(ACCOUNT_FILTER_ALL),
  postingLocked: parseAsStringLiteral(ACCOUNT_FLAG_FILTERS).withDefault(ACCOUNT_FILTER_ALL),
  ownOnly: parseAsBoolean.withDefault(false),
  [SELECTED_ACCOUNT_PARAM]: parseAsString,
};

export type TAccountPageParams = inferParserType<typeof accountPageSearchParams>;

/**
 * The filter of the API for what the page shows; a filter set to all is left out, but for the
 * status, which the API takes as active accounts only when it is missing.
 */
export const toAccountFilter = (params: TAccountPageParams): IAccountListFilter => {
  const q = params.q.trim();
  return {
    ...(q === '' ? {} : { q }),
    ...(params.type === ACCOUNT_FILTER_ALL ? {} : { type: params.type }),
    status: params.status,
    ...(params.isPostable === ACCOUNT_FILTER_ALL
      ? {}
      : { isPostable: params.isPostable === 'yes' }),
    ...(params.postingLocked === ACCOUNT_FILTER_ALL
      ? {}
      : { postingLocked: params.postingLocked === 'yes' }),
    ...(params.ownOnly ? { ownOnly: true } : {}),
  };
};

/** `?q=64&isPostable=false`, or nothing. */
export const composeAccountQueryString = (filter: IAccountListFilter): string => {
  const search = new URLSearchParams(
    Object.entries(filter).map(([key, value]) => [key, String(value)]),
  ).toString();
  return search === '' ? '' : `?${search}`;
};
