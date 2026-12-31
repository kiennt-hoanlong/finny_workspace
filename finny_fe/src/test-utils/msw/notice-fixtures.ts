import { ENoticeGroup, ENoticeReason, ENoticeStatus, NOTICE_LIST_PAGE_SIZE } from '@finny/shared';

import type {
  INoticeDetail,
  INoticeFilters,
  INoticeListItem,
  INoticeResendBatch,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

/** A failed notice of Hoàn Long the viewer may send again (Figma 3217:18486). */
export const failedNoticeFixture: INoticeListItem = {
  id: '6f1c2a34-0000-4000-8000-000000000001',
  createdAt: '2027-01-13T02:30:00.000Z',
  recipientName: 'Kế toán trưởng',
  companyName: 'Hoàn Long',
  group: ENoticeGroup.Task,
  title: 'Finny: nhớ đổi mã bên MISA',
  status: ENoticeStatus.Failed,
  reason: ENoticeReason.RecipientNotFound,
  sentAt: null,
  readAt: null,
  canResend: true,
  isBeingSent: false,
  lostRoleName: null,
};

/** A failed notice of no company: nobody knows whether it arrived, and its role was given up. */
export const unknownNoticeFixture: INoticeListItem = {
  ...failedNoticeFixture,
  id: '6f1c2a34-0000-4000-8000-000000000002',
  createdAt: '2027-01-13T01:50:00.000Z',
  recipientName: 'Tổng giám đốc Hoàn Long',
  companyName: null,
  group: ENoticeGroup.Control,
  title: 'Finny: thông báo kiểm soát',
  reason: ENoticeReason.DeliveryUnknown,
  lostRoleName: 'Tổng giám đốc',
};

export const sentNoticeFixture: INoticeListItem = {
  ...failedNoticeFixture,
  id: '6f1c2a34-0000-4000-8000-000000000003',
  recipientName: 'Trưởng bộ phận kinh doanh',
  status: ENoticeStatus.Sent,
  reason: null,
  sentAt: '2027-01-13T02:30:00.000Z',
  readAt: '2027-01-13T03:12:00.000Z',
  canResend: false,
};

export const composeNoticePage = (
  items: INoticeListItem[],
): IPaginatedResponse<INoticeListItem> => ({
  items,
  meta: { page: 1, limit: NOTICE_LIST_PAGE_SIZE, total: items.length, totalPages: 1 },
});

export const noticePageFixture = composeNoticePage([
  failedNoticeFixture,
  sentNoticeFixture,
  unknownNoticeFixture,
]);

export const noticeDetailFixture: INoticeDetail = {
  ...failedNoticeFixture,
  sentByRoleName: 'Kế toán trưởng',
  eventKey: 'SK-20270113-0001',
  body: 'Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200',
  recordLabel: 'Đối tác DT00200',
  autoRetries: 0,
  firstSilentAt: null,
  providerMessageId: null,
  larkAccount: null,
};

export const noticeFiltersFixture: INoticeFilters = {
  recipients: [{ id: 'user-kt', name: 'Kế toán trưởng' }],
  companies: [{ id: 'company-hl', code: 'HL', name: 'Hoàn Long' }],
  canResend: true,
  warning: null,
};

export const resendBatchFixture: INoticeResendBatch = {
  id: '6f1c2a34-0000-4000-8000-0000000000b1',
  total: 2,
  isFinished: true,
  sent: 1,
  failed: 1,
  waiting: 0,
  stopped: 0,
  locked: 0,
  skipped: 0,
};
