import { ECatalogStatusFilter, ESampleEntryOrigin } from '@finny/shared';
import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_SAMPLE_ENTRY_PARAM } from './config';

import type { ISampleEntryListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** A filter left at its default: every voucher type, expense item, origin. */
export const SAMPLE_ENTRY_FILTER_ALL = 'all';

export const SAMPLE_ENTRY_ORIGIN_FILTERS = [
  SAMPLE_ENTRY_FILTER_ALL,
  ...Object.values(ESampleEntryOrigin),
] as const;

export const SAMPLE_ENTRY_STATUS_FILTERS = Object.values(ECatalogStatusFilter);

/** The columns a press on the header sorts by (FIN-02 mục 2.3 dòng 7); by code to start with. */
export const SAMPLE_ENTRY_SORT_KEYS = [
  'code',
  'name',
  'voucherType',
  'expenseItem',
  'cashFlowTargets',
  'lineCount',
  'origin',
  'status',
] as const;

export type TSampleEntrySortKey = (typeof SAMPLE_ENTRY_SORT_KEYS)[number];

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;

export type TSortDirection = (typeof SORT_DIRECTIONS)[number];

/**
 * URL state of the list (4.11 bước 1): search, the four filters (Đang dùng by default), the order,
 * the page and the entry selected after a write. The catalogue is read whole and paged here.
 */
export const sampleEntryPageSearchParams = {
  q: parseAsString.withDefault(''),
  voucherType: parseAsString.withDefault(SAMPLE_ENTRY_FILTER_ALL),
  expenseItem: parseAsString.withDefault(SAMPLE_ENTRY_FILTER_ALL),
  origin: parseAsStringLiteral(SAMPLE_ENTRY_ORIGIN_FILTERS).withDefault(SAMPLE_ENTRY_FILTER_ALL),
  status: parseAsStringLiteral(SAMPLE_ENTRY_STATUS_FILTERS).withDefault(
    ECatalogStatusFilter.Active,
  ),
  sort: parseAsStringLiteral(SAMPLE_ENTRY_SORT_KEYS).withDefault('code'),
  direction: parseAsStringLiteral(SORT_DIRECTIONS).withDefault('asc'),
  // No default: without a page the list opens where the selected row is (QT-93 a).
  page: parseAsInteger,
  [SELECTED_SAMPLE_ENTRY_PARAM]: parseAsString,
};

export type TSampleEntryPageParams = inferParserType<typeof sampleEntryPageSearchParams>;

/** The query of the API for what the page shows; a default filter is left out. */
export const toSampleEntryQuery = ({
  q,
  voucherType,
  expenseItem,
  origin,
  status,
}: TSampleEntryPageParams): ISampleEntryListQuery => ({
  ...(q.trim() === '' ? {} : { search: q.trim() }),
  ...(voucherType === SAMPLE_ENTRY_FILTER_ALL ? {} : { voucherTypeId: voucherType }),
  ...(expenseItem === SAMPLE_ENTRY_FILTER_ALL ? {} : { expenseItemId: expenseItem }),
  ...(origin === SAMPLE_ENTRY_FILTER_ALL ? {} : { origin }),
  status,
});
