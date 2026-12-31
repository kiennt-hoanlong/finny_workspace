import {
  ENoticeGroup,
  ENoticeReason,
  ENoticeSort,
  ENoticeStatus,
  ESortOrder,
  NOTICE_LIST_PAGE_SIZE,
  NOTICE_LIST_PAGE_SIZES,
} from '@finny/shared';
import { parseAsInteger, parseAsNumberLiteral, parseAsString, parseAsStringLiteral } from 'nuqs';

import { parseAsIsoDay } from '@/lib';

import type { INoticeListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/**
 * URL state of "Thông báo đã gửi" (FIN-04 UC-02, "Thông tin lưu"). Nothing is filtered by default:
 * the list shows every notice, the newest first. `notice` is the row whose details are open.
 */
export const noticeListSearchParams = {
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
  limit: parseAsNumberLiteral(NOTICE_LIST_PAGE_SIZES).withDefault(NOTICE_LIST_PAGE_SIZE),
  recipientId: parseAsString,
  companyId: parseAsString,
  group: parseAsStringLiteral(Object.values(ENoticeGroup)),
  status: parseAsStringLiteral(Object.values(ENoticeStatus)),
  reason: parseAsStringLiteral(Object.values(ENoticeReason)),
  from: parseAsIsoDay,
  to: parseAsIsoDay,
  sort: parseAsStringLiteral(Object.values(ENoticeSort)),
  order: parseAsStringLiteral(Object.values(ESortOrder)),
  notice: parseAsString,
};

export type TNoticeListParams = inferParserType<typeof noticeListSearchParams>;

/** Every filter let go of, and the first page: what "Xóa bộ lọc" writes to the address. */
export const NO_NOTICE_FILTERS = {
  q: null,
  page: null,
  recipientId: null,
  companyId: null,
  group: null,
  status: null,
  reason: null,
  from: null,
  to: null,
} satisfies Partial<Record<keyof TNoticeListParams, null>>;

/** "Ngày bắt đầu sau ngày kết thúc": such a range filters nothing and is told under the boxes. */
export const isRangeInverted = ({ from, to }: Pick<TNoticeListParams, 'from' | 'to'>): boolean =>
  from !== null && to !== null && from > to;

/** The filters beside the search box hold something. */
export const hasNoticeFilters = (params: TNoticeListParams): boolean =>
  params.q !== '' ||
  [
    params.recipientId,
    params.companyId,
    params.group,
    params.status,
    params.reason,
    params.from,
    params.to,
  ].some((value) => value !== null);

/** What `GET /notices` is asked for the list the URL describes. */
export const toNoticeListQuery = (params: TNoticeListParams): INoticeListQuery => {
  const isInverted = isRangeInverted(params);
  return {
    page: params.page,
    limit: params.limit,
    q: params.q,
    recipientId: params.recipientId ?? undefined,
    companyId: params.companyId ?? undefined,
    group: params.group ?? undefined,
    status: params.status ?? undefined,
    reason: params.reason ?? undefined,
    from: isInverted ? undefined : (params.from ?? undefined),
    to: isInverted ? undefined : (params.to ?? undefined),
    sort: params.sort ?? undefined,
    order: params.order ?? undefined,
  };
};
