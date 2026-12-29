import { NOTICE_SEARCH_MAX_LENGTH } from '@finny/shared';

import { apiClient } from '@/lib';

import {
  larkPauseWarningSchema,
  noticeDetailSchema,
  noticeFiltersSchema,
  noticeOpeningSchema,
  noticePageSchema,
  noticeResendBatchSchema,
  noticeResendOutcomeSchema,
} from './schemas';

import type {
  ILarkPauseWarning,
  INoticeDetail,
  INoticeFilters,
  INoticeListItem,
  INoticeListQuery,
  INoticeOpening,
  INoticeResendBatch,
  INoticeResendOutcome,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

/**
 * The query string of the list. A value left out is not sent, so the backend default applies. The
 * filter comes from the URL: a hand-edited page or search text is kept inside what the backend
 * accepts.
 */
const toQueryString = ({ page, q, ...filters }: INoticeListQuery): string => {
  const query = new URLSearchParams();
  const params = {
    ...filters,
    page: page !== undefined && Number.isInteger(page) && page > 1 ? page : 1,
    q: q?.trim().slice(0, NOTICE_SEARCH_MAX_LENGTH),
  };
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value));
  });
  return `?${query.toString()}`;
};

const noticePath = (id: string): string => `/notices/${encodeURIComponent(id)}`;

export const getNotices = async (
  filter: INoticeListQuery,
): Promise<IPaginatedResponse<INoticeListItem>> =>
  apiClient(`/notices${toQueryString(filter)}`, noticePageSchema);

export const getNoticeFilters = async (): Promise<INoticeFilters> =>
  apiClient('/notices/filters', noticeFiltersSchema);

export const getNotice = async (id: string): Promise<INoticeDetail> =>
  apiClient(noticePath(id), noticeDetailSchema);

/** "Gửi lại" of one failed notice (UC-02, step 5): the same recipient, text and link. */
export const resendNotice = async (id: string): Promise<INoticeResendOutcome> =>
  apiClient(`${noticePath(id)}/resend`, noticeResendOutcomeSchema, { method: 'POST', body: '{}' });

/** "Gửi lại các dòng đã chọn" (UC-02 A2): the server sends them one by one, in the background. */
export const startResendBatch = async (noticeIds: string[]): Promise<INoticeResendBatch> =>
  apiClient('/notices/resend-batches', noticeResendBatchSchema, {
    method: 'POST',
    body: JSON.stringify({ noticeIds }),
  });

export const getResendBatch = async (id: string): Promise<INoticeResendBatch> =>
  apiClient(`/notices/resend-batches/${encodeURIComponent(id)}`, noticeResendBatchSchema);

/**
 * "Mở trong Finny" of a notice (FIN-04 "Mở bản ghi từ thông báo"): the server finds the record,
 * chooses the company to see it in, and notes that the recipient read the notice.
 */
export const openNotice = async (id: string): Promise<INoticeOpening> =>
  apiClient(`${noticePath(id)}/opening`, noticeOpeningSchema, { method: 'POST', body: '{}' });

/** The pause of every send through Lark, for the home page of an administrator; `null` for none. */
export const getLarkPauseWarning = async (): Promise<ILarkPauseWarning | null> =>
  apiClient('/notices/pause-warning', larkPauseWarningSchema);
