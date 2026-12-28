import { ECashSourceKind, ECashSourceStatus } from '@finny/shared';
import { parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import { CASH_SOURCE_LINKED_PARAM } from '@/constants';

import { SELECTED_CASH_SOURCE_PARAM } from './config';

import type { ICashSourceQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** A filter left at its default: every kind; every status but Ngừng dùng (UC 4.16 bước 1). */
export const CASH_SOURCE_FILTER_ALL = 'all';

export const CASH_SOURCE_KIND_FILTERS = [
  CASH_SOURCE_FILTER_ALL,
  ...Object.values(ECashSourceKind),
] as const;

export const CASH_SOURCE_STATUS_FILTERS = [
  CASH_SOURCE_FILTER_ALL,
  ...Object.values(ECashSourceStatus),
] as const;

/** The columns a press on the header sorts by (FIN-02 mục 2.3 dòng 7); by code to start with. */
export const CASH_SOURCE_SORT_KEYS = [
  'code',
  'name',
  'kind',
  'bank',
  'accountNumber',
  'currency',
  'account',
  'custodian',
  'status',
] as const;

export type TCashSourceSortKey = (typeof CASH_SOURCE_SORT_KEYS)[number];

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;

export type TSortDirection = (typeof SORT_DIRECTIONS)[number];

/**
 * URL state of the list: the three filters, the order, the page, and the source selected after a
 * write. The list is read whole and paged here: a company has few sources.
 */
export const cashSourcePageSearchParams = {
  sort: parseAsStringLiteral(CASH_SOURCE_SORT_KEYS).withDefault('code'),
  direction: parseAsStringLiteral(SORT_DIRECTIONS).withDefault('asc'),
  // No default: without a page the list opens where the selected row is (QT-93 a).
  page: parseAsInteger,
  kind: parseAsStringLiteral(CASH_SOURCE_KIND_FILTERS).withDefault(CASH_SOURCE_FILTER_ALL),
  status: parseAsStringLiteral(CASH_SOURCE_STATUS_FILTERS).withDefault(CASH_SOURCE_FILTER_ALL),
  missingFile: parseAsBoolean.withDefault(false),
  [SELECTED_CASH_SOURCE_PARAM]: parseAsString,
  [CASH_SOURCE_LINKED_PARAM]: parseAsBoolean.withDefault(false),
};

export type TCashSourcePageParams = inferParserType<typeof cashSourcePageSearchParams>;

/** The query of the API for what the page shows; a default is left out. */
export const toCashSourceQuery = ({
  kind,
  status,
  missingFile,
}: TCashSourcePageParams): ICashSourceQuery => ({
  ...(kind === CASH_SOURCE_FILTER_ALL ? {} : { kind }),
  ...(status === CASH_SOURCE_FILTER_ALL ? {} : { status }),
  ...(missingFile ? { isMissingFile: true } : {}),
});
