import { EPartnerStatus } from '@finny/shared';
import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import type { IPartnerListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** Rows on one page of the partner list: the design reads "50 dòng mỗi trang". */
export const PARTNER_LIST_PAGE_SIZE = 50;

/** How long the search box waits after the last keystroke before it searches. */
export const PARTNER_SEARCH_DEBOUNCE_MS = 300;

/** Filter value that keeps every value of its field: every role, status, result or source. */
export const PARTNER_FILTER_ALL = 'all';

export const PARTNER_ROLE_FILTERS = [PARTNER_FILTER_ALL, 'customer', 'supplier'] as const;

export type TPartnerRoleFilter = (typeof PARTNER_ROLE_FILTERS)[number];

export const PARTNER_STATUS_FILTERS = [
  PARTNER_FILTER_ALL,
  ...Object.values(EPartnerStatus),
] as const;

export type TPartnerStatusFilter = (typeof PARTNER_STATUS_FILTERS)[number];

/**
 * URL state of the partner list. The list opens on partners in use, as in the design; "all
 * statuses" needs its own value because an absent `status` means that default.
 */
export const partnerListSearchParams = {
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
  role: parseAsStringLiteral(PARTNER_ROLE_FILTERS).withDefault(PARTNER_FILTER_ALL),
  status: parseAsStringLiteral(PARTNER_STATUS_FILTERS).withDefault(EPartnerStatus.Active),
};

export type TPartnerListParams = inferParserType<typeof partnerListSearchParams>;

/** Whether the list shows something narrower than its default view. */
export const isPartnerListFiltered = ({ q, role, status }: TPartnerListParams): boolean =>
  q.trim() !== '' || role !== PARTNER_FILTER_ALL || status !== EPartnerStatus.Active;

/**
 * What `GET /partners` is asked for the list the URL describes. `getPartners` keeps a page or a
 * search text edited by hand inside what the backend accepts.
 */
export const toPartnerListQuery = ({
  q,
  page,
  role,
  status,
}: TPartnerListParams): IPartnerListQuery => ({
  page,
  limit: PARTNER_LIST_PAGE_SIZE,
  q,
  isCustomer: role === 'customer' ? true : undefined,
  isSupplier: role === 'supplier' ? true : undefined,
  status: status === PARTNER_FILTER_ALL ? undefined : status,
});
