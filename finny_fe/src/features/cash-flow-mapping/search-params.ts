import { ECashFlowClassification, ECashFlowDirection } from '@finny/shared';
import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_MAPPING_PARAM } from './config';

import type { ICashFlowMappingListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** A filter left at its default: both directions, every line. */
export const CASH_FLOW_FILTER_ALL = 'all';

/** "Không tính" among the lines, in the filter and in the form. */
export const EXCLUDED_INDICATOR = ECashFlowClassification.Excluded;

export const DIRECTIONS = Object.values(ECashFlowDirection);

export const DIRECTION_FILTERS = [CASH_FLOW_FILTER_ALL, ...DIRECTIONS] as const;

/** The columns a press on the header sorts by (FIN-02 mục 2.3 dòng 7). */
export const MAPPING_SORT_KEYS = [
  'direction',
  'contraAccount',
  'sampleEntry',
  'indicator',
  'origin',
  'updatedBy',
] as const;

export type TMappingSortKey = (typeof MAPPING_SORT_KEYS)[number];

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;

export type TSortDirection = (typeof SORT_DIRECTIONS)[number];

/**
 * URL state of the list (4.19 bước 1, 2): the search, the two filters, the order, the page and the
 * row selected after a write. The mapping is read whole and paged here.
 */
export const cashFlowMappingPageSearchParams = {
  q: parseAsString.withDefault(''),
  direction: parseAsStringLiteral(DIRECTION_FILTERS).withDefault(CASH_FLOW_FILTER_ALL),
  indicator: parseAsString.withDefault(CASH_FLOW_FILTER_ALL),
  // No default: until a header is pressed the rows keep the order of the backend (QT-90).
  sort: parseAsStringLiteral(MAPPING_SORT_KEYS),
  order: parseAsStringLiteral(SORT_DIRECTIONS).withDefault('asc'),
  // No default: without a page the list opens where the selected row is (QT-93 a).
  page: parseAsInteger,
  [SELECTED_MAPPING_PARAM]: parseAsString,
};

export type TMappingPageParams = inferParserType<typeof cashFlowMappingPageSearchParams>;

export type TMappingFilters = Pick<TMappingPageParams, 'q' | 'direction' | 'indicator'>;

/** The query of the API for what the page shows; a default filter is left out. */
export const toMappingQuery = ({
  q,
  direction,
  indicator,
}: TMappingFilters): ICashFlowMappingListQuery => ({
  ...(direction === CASH_FLOW_FILTER_ALL ? {} : { direction }),
  ...(indicator === CASH_FLOW_FILTER_ALL ? {} : { indicator }),
  ...(q.trim() === '' ? {} : { search: q.trim() }),
});
