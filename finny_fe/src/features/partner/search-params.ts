import { EPartnerSort, EPartnerSource, EPartnerStatus, ESortDirection } from '@finny/shared';
import { createParser, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';
import { z } from 'zod';

import { isRangeBackwards, parseAsIsoDay } from '@/lib';
import { readIsoDate } from '@mindra-ui';

import type { IPartnerListQuery, TPartnerExportQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** Rows on one page of the partner list: the design reads "50 dòng mỗi trang". */
export const PARTNER_LIST_PAGE_SIZE = 50;

/** How long the search box waits after the last keystroke before it searches. */
export const PARTNER_SEARCH_DEBOUNCE_MS = 300;

/** Filter value that keeps every value of its field: every role, status, result or source. */
export const PARTNER_FILTER_ALL = 'all';

export const PARTNER_ROLE_FILTERS = [PARTNER_FILTER_ALL, 'customer', 'supplier'] as const;

export const PARTNER_STATUS_FILTERS = [
  PARTNER_FILTER_ALL,
  ...Object.values(EPartnerStatus),
] as const;

/** "Nguồn tạo", in the order of UC 4.1 step 4. */
export const PARTNER_SOURCE_FILTERS = [
  PARTNER_FILTER_ALL,
  EPartnerSource.Manual,
  EPartnerSource.QuickCreate,
  EPartnerSource.Excel,
  EPartnerSource.Seeded,
] as const;

/** "Công ty trong nhóm" (QT-06): the partners that are one of our own companies, or the others. */
export const PARTNER_INTERNAL_FILTERS = [PARTNER_FILTER_ALL, 'yes', 'no'] as const;

/**
 * A day of the "Ngày tạo" filter as the API takes it: `yyyy-mm-dd`, a day that exists. Anything
 * else, as in a hand-edited address, is no day: the list then ignores it instead of failing.
 */
export const toPartnerDay = (text: string): string | null => readIsoDate(text);

/** The id of a partner group. Anything else, in a hand-edited address, filters nothing. */
const parseAsGroupId = createParser({
  parse: (text) => z.uuid().safeParse(text).data ?? null,
  serialize: String,
});

/**
 * URL state of the partner list. The list opens on partners in use, as in the design; "all
 * statuses" needs its own value because an absent `status` means that default.
 */
export const partnerListSearchParams = {
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
  role: parseAsStringLiteral(PARTNER_ROLE_FILTERS).withDefault(PARTNER_FILTER_ALL),
  status: parseAsStringLiteral(PARTNER_STATUS_FILTERS).withDefault(EPartnerStatus.Active),
  source: parseAsStringLiteral(PARTNER_SOURCE_FILTERS).withDefault(PARTNER_FILTER_ALL),
  internal: parseAsStringLiteral(PARTNER_INTERNAL_FILTERS).withDefault(PARTNER_FILTER_ALL),
  group: parseAsGroupId,
  createdFrom: parseAsIsoDay,
  createdTo: parseAsIsoDay,
  /** The column the list is sorted by; the other columns do not sort it (UC 4.1 step 1). */
  sort: parseAsStringLiteral(Object.values(EPartnerSort)).withDefault(EPartnerSort.Code),
  direction: parseAsStringLiteral(Object.values(ESortDirection)).withDefault(ESortDirection.Asc),
};

export type TPartnerListParams = inferParserType<typeof partnerListSearchParams>;

/**
 * "Xóa bộ lọc": every filter goes back to its default, on the first page; the words searched for
 * stay (UC 4.1 step 4), and so does the order of the list.
 */
export const PARTNER_FILTERS_CLEARED = {
  page: null,
  role: null,
  status: null,
  source: null,
  internal: null,
  group: null,
  createdFrom: null,
  createdTo: null,
} as const satisfies Record<Exclude<keyof TPartnerListParams, 'q' | 'sort' | 'direction'>, null>;

/** Whether the list shows something narrower than its default view. */
export const isPartnerListFiltered = ({
  q,
  role,
  status,
  source,
  internal,
  group,
  createdFrom,
  createdTo,
}: TPartnerListParams): boolean =>
  q.trim() !== '' ||
  role !== PARTNER_FILTER_ALL ||
  status !== EPartnerStatus.Active ||
  source !== PARTNER_FILTER_ALL ||
  internal !== PARTNER_FILTER_ALL ||
  group !== null ||
  createdFrom !== null ||
  createdTo !== null;

/**
 * The partners the URL's search and filters describe, without the page: "Xuất ra Excel" takes
 * exactly this (QT-36 a), and `POST /partners/export` refuses a page or a page size. A range of
 * days that runs backwards filters nothing (UC 4.1 step 4).
 */
export const toPartnerListFilter = ({
  q,
  role,
  status,
  source,
  internal,
  group,
  createdFrom,
  createdTo,
}: TPartnerListParams): TPartnerExportQuery => {
  const hasDays = !isRangeBackwards({ from: createdFrom, to: createdTo });
  return {
    q,
    isCustomer: role === 'customer' ? true : undefined,
    isSupplier: role === 'supplier' ? true : undefined,
    status: status === PARTNER_FILTER_ALL ? undefined : status,
    source: source === PARTNER_FILTER_ALL ? undefined : source,
    isInternal: internal === PARTNER_FILTER_ALL ? undefined : internal === 'yes',
    groupId: group ?? undefined,
    createdFrom: hasDays ? (createdFrom ?? undefined) : undefined,
    createdTo: hasDays ? (createdTo ?? undefined) : undefined,
  };
};

/**
 * What `GET /partners` is asked for the list the URL describes. `getPartners` keeps a page or a
 * search text edited by hand inside what the backend accepts. The order is left out while it is the
 * default one: a backend still on the release before refuses a parameter it does not know.
 */
export const toPartnerListQuery = (params: TPartnerListParams): IPartnerListQuery => ({
  page: params.page,
  limit: PARTNER_LIST_PAGE_SIZE,
  sort: params.sort === EPartnerSort.Code ? undefined : params.sort,
  direction: params.direction === ESortDirection.Asc ? undefined : params.direction,
  ...toPartnerListFilter(params),
});
