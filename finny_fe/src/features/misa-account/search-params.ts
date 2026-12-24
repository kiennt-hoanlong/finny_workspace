import { EMisaAccountFilter } from '@finny/shared';
import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import {
  MISA_ACCOUNT_COLUMNS,
  MISA_ACCOUNT_FILTERS,
  MISA_ACCOUNT_PARAMS,
  SORT_DIRECTIONS,
} from './config';

import type { IMisaAccountListFilter } from '@finny/shared';

/**
 * URL state of the list. Without a column the rows come in the order of bước 1; without a page the
 * list opens where the selected row is (QT-93 a).
 */
export const misaAccountPageSearchParams = {
  [MISA_ACCOUNT_PARAMS.search]: parseAsString.withDefault(''),
  [MISA_ACCOUNT_PARAMS.show]: parseAsStringLiteral(MISA_ACCOUNT_FILTERS).withDefault(
    EMisaAccountFilter.All,
  ),
  [MISA_ACCOUNT_PARAMS.sort]: parseAsStringLiteral(MISA_ACCOUNT_COLUMNS),
  [MISA_ACCOUNT_PARAMS.direction]: parseAsStringLiteral(SORT_DIRECTIONS).withDefault('asc'),
  [MISA_ACCOUNT_PARAMS.page]: parseAsInteger,
  [MISA_ACCOUNT_PARAMS.selected]: parseAsString,
};

/** The query of the API for the rows on screen; a default is left out. */
export const composeMisaAccountQueryString = ({ q, show }: IMisaAccountListFilter): string => {
  const search = new URLSearchParams();
  if (q) search.set('q', q);
  if (show && show !== EMisaAccountFilter.All) search.set('show', show);
  return search.size > 0 ? `?${search.toString()}` : '';
};
