import { ELockStatus } from '@finny/shared';
import { parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_FISCAL_YEAR_PARAM, SELECTED_PERIOD_PARAM } from './config';

import type { IAccountingPeriodListFilter, IFiscalYearListFilter } from '@finny/shared';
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

/**
 * URL state of the periods of a year (UC 4.4 bước 1): the status filter, "Đang mở" to start with
 * so the period to lock is on top, and the period selected after a lock or a reopening.
 */
export const periodPageSearchParams = {
  status: parseAsStringLiteral(FISCAL_YEAR_STATUS_FILTERS).withDefault(ELockStatus.Open),
  [SELECTED_PERIOD_PARAM]: parseAsString,
};

export type TPeriodPageParams = inferParserType<typeof periodPageSearchParams>;

/** The filter of the API for the periods on screen; "Tất cả" is left out. */
export const toPeriodFilter = ({ status }: TPeriodPageParams): IAccountingPeriodListFilter =>
  status === FISCAL_YEAR_STATUS_ALL ? {} : { status };
