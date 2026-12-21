import { ELockStatus } from '@finny/shared';
import { parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_FISCAL_YEAR_PARAM } from './config';

import type { IFiscalYearListFilter } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** Filter value that keeps the years of every status: the default (UC 4.3 bước 1). */
export const FISCAL_YEAR_STATUS_ALL = 'all';

export const FISCAL_YEAR_STATUS_FILTERS = [
  FISCAL_YEAR_STATUS_ALL,
  ELockStatus.Open,
  ELockStatus.Locked,
] as const;

/** URL state of the list: the status filter and the year selected after a write. */
export const fiscalYearPageSearchParams = {
  status: parseAsStringLiteral(FISCAL_YEAR_STATUS_FILTERS).withDefault(FISCAL_YEAR_STATUS_ALL),
  [SELECTED_FISCAL_YEAR_PARAM]: parseAsString,
};

export type TFiscalYearPageParams = inferParserType<typeof fiscalYearPageSearchParams>;

/** The filter of the API for what the page shows; "Tất cả" is left out. */
export const toFiscalYearFilter = ({ status }: TFiscalYearPageParams): IFiscalYearListFilter =>
  status === FISCAL_YEAR_STATUS_ALL ? {} : { status };
