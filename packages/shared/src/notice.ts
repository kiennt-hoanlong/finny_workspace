/**
 * FIN-04: a notice is one message of Finny to one person. This file holds what the backend and the
 * "Thông báo đã gửi" screen agree on; who receives what is each module's to say.
 */

/** FIN-04 "Nhóm thông báo và kênh gửi": the list is closed. */
export const ENoticeGroup = {
  Control: 'CONTROL',
  Approval: 'APPROVAL',
  Task: 'TASK',
  Info: 'INFO',
} as const;

export type ENoticeGroup = (typeof ENoticeGroup)[keyof typeof ENoticeGroup];

/** FIN-04 "Trạng thái gửi". `Stopped` is final: nothing sends the notice again. */
export const ENoticeStatus = {
  Waiting: 'WAITING',
  Retrying: 'RETRYING',
  Sent: 'SENT',
  Failed: 'FAILED',
  Stopped: 'STOPPED',
} as const;

export type ENoticeStatus = (typeof ENoticeStatus)[keyof typeof ENoticeStatus];

/**
 * Why a notice is not sent ("Lý do gửi lỗi"): a closed list of fixed sentences, never what Lark
 * answered. The screen turns a code into its sentence.
 */
export const ENoticeReason = {
  RecipientNotFound: 'RECIPIENT_NOT_FOUND',
  RecipientOutOfScope: 'RECIPIENT_OUT_OF_SCOPE',
  MessagingRefused: 'MESSAGING_REFUSED',
  InvalidContent: 'INVALID_CONTENT',
  Rejected: 'REJECTED',
  LinkedToOtherUser: 'LINKED_TO_OTHER_USER',
  /** Lark did not answer a send: the person may have the message. */
  DeliveryUnknown: 'DELIVERY_UNKNOWN',
  WaitedTooLong: 'WAITED_TOO_LONG',
  /** The four general failures, which pause every send. */
  LarkSilent: 'LARK_SILENT',
  LarkBadCredentials: 'LARK_BAD_CREDENTIALS',
  LarkMissingPermission: 'LARK_MISSING_PERMISSION',
  LarkNotConfigured: 'LARK_NOT_CONFIGURED',
  /** No connection was made: the message certainly did not leave. */
  LarkUnreachable: 'LARK_UNREACHABLE',
  RecipientLocked: 'RECIPIENT_LOCKED',
  RecipientGone: 'RECIPIENT_GONE',
} as const;

export type ENoticeReason = (typeof ENoticeReason)[keyof typeof ENoticeReason];

/** "Tạm dừng gửi khi Lark lỗi chung": a failure of Lark as a whole, not of one notice. */
export const NOTICE_GENERAL_REASONS = [
  ENoticeReason.LarkSilent,
  ENoticeReason.LarkBadCredentials,
  ENoticeReason.LarkMissingPermission,
  ENoticeReason.LarkNotConfigured,
] as const;

export type TNoticeGeneralReason = (typeof NOTICE_GENERAL_REASONS)[number];

export const isNoticeGeneralReason = (reason: string | null): reason is TNoticeGeneralReason =>
  (NOTICE_GENERAL_REASONS as readonly string[]).includes(reason ?? '');

export const NOTICE_EVENT_KEY_MAX_LENGTH = 100;
export const NOTICE_TITLE_MAX_LENGTH = 255;
/** A notice without a title of its own takes this much of its body. */
export const NOTICE_TITLE_FROM_BODY_LENGTH = 40;
/** Text a person typed is cut to this length inside a notice. */
export const NOTICE_TYPED_TEXT_MAX_LENGTH = 100;

/**
 * Text someone typed, as a notice carries it: no control characters, at most 100 characters. It is
 * always shown as plain text.
 */
export const cleanNoticeText = (value: string): string =>
  Array.from(value.replace(/\p{Cc}|\u2028|\u2029/gu, ''))
    .slice(0, NOTICE_TYPED_TEXT_MAX_LENGTH)
    .join('');

/** "Tin Lark không có tiêu đề riêng thì lấy 40 ký tự đầu của nội dung". */
export const composeNoticeTitle = (body: string): string =>
  Array.from(body).slice(0, NOTICE_TITLE_FROM_BODY_LENGTH).join('');

/** The page a button of a Lark message opens: it finds the record of the notice and goes there. */
export const LARK_OPEN_PATH = '/lark/open';

export const composeLarkOpenPath = (noticeId: string): string =>
  `${LARK_OPEN_PATH}/${encodeURIComponent(noticeId)}`;

export const NOTICE_LIST_PAGE_SIZE = 50;
/**
 * The sizes "Số dòng mỗi trang" offers. No more than `NOTICE_RESEND_MAX`: every failed row of a page
 * can be marked and sent again at once.
 */
export const NOTICE_LIST_PAGE_SIZES = [20, NOTICE_LIST_PAGE_SIZE] as const;
export const NOTICE_SEARCH_MAX_LENGTH = 100;
/** "Số dòng gửi lại một lần". */
export const NOTICE_RESEND_MAX = 50;

/** The value of the company filter that means "no company" ("Dùng chung"). */
export const NOTICE_SHARED_COMPANY = 'shared';

/** The columns the list sorts by; `group` sorts by the group, then the title. */
export const ENoticeSort = {
  CreatedAt: 'createdAt',
  Recipient: 'recipient',
  Company: 'company',
  Group: 'group',
  Status: 'status',
  Reason: 'reason',
  SentAt: 'sentAt',
  ReadAt: 'readAt',
} as const;

export type ENoticeSort = (typeof ENoticeSort)[keyof typeof ENoticeSort];

export const ESortOrder = { Asc: 'asc', Desc: 'desc' } as const;

export type ESortOrder = (typeof ESortOrder)[keyof typeof ESortOrder];

/** Query of `GET /notices` (FIN-04 UC-02, "Thông tin lưu"). */
export interface INoticeListQuery {
  page?: number;
  limit?: number;
  /** Found anywhere in the title, the text or the label of the record, whatever the case. */
  q?: string;
  recipientId?: string;
  /** A company id, or `NOTICE_SHARED_COMPANY`. */
  companyId?: string;
  group?: ENoticeGroup;
  status?: ENoticeStatus;
  reason?: ENoticeReason;
  /** Days in Viet Nam (`yyyy-mm-dd`), both included, of when the notice was written. */
  from?: string;
  to?: string;
  sort?: ENoticeSort;
  order?: ESortOrder;
}

/** One row of "Thông báo đã gửi". */
export interface INoticeListItem {
  id: string;
  createdAt: string;
  recipientName: string;
  /** `null`: a notice of no company. */
  companyName: string | null;
  group: ENoticeGroup;
  title: string;
  status: ENoticeStatus;
  reason: ENoticeReason | null;
  sentAt: string | null;
  readAt: string | null;
  /** The notice has failed and the viewer may send it again. */
  canResend: boolean;
  /** A send of it is under way: nobody can start another. */
  isBeingSent: boolean;
  /** UC-02 A9: sent to a role its recipient no longer holds; the name of that role. */
  lostRoleName: string | null;
}

export interface INoticeDetail extends INoticeListItem {
  /** The role the notice was sent to, by its name of today; `null` for a named person. */
  sentByRoleName: string | null;
  eventKey: string;
  body: string;
  recordLabel: string | null;
  autoRetries: number;
  firstSilentAt: string | null;
  providerMessageId: string | null;
  larkAccount: string | null;
}

export interface INoticeFilterRecipient {
  id: string;
  name: string;
}

export interface INoticeFilterCompany {
  id: string;
  code: string;
  name: string;
}

/**
 * FIN-04 "Cảnh báo: số và giờ": notices that failed and whose word to the administrators failed
 * too. `since` is when the oldest of them was written.
 */
export interface INoticeWarning {
  count: number;
  since: string;
}

/** What the filters of the screen offer, and the warning above it. */
export interface INoticeFilters {
  recipients: INoticeFilterRecipient[];
  companies: INoticeFilterCompany[];
  /** The viewer may send notices again at one company at least. */
  canResend: boolean;
  /** `null`: nothing to warn of, or the viewer may not send again. */
  warning: INoticeWarning | null;
}

/** How a press of "Gửi lại" ended (FIN-04 UC-02, step 6). */
export const ENoticeResendResult = {
  Sent: 'SENT',
  /** Still failed; `reason` is that of this send (E2). */
  Failed: 'FAILED',
  /** Left to the queue: sending is paused, or Lark could not be reached (E5). */
  Waiting: 'WAITING',
  /** The recipient resigned, or is locked for more than 14 days (E6). */
  Stopped: 'STOPPED',
  /** The recipient is locked: nothing was sent (E7). */
  RecipientLocked: 'RECIPIENT_LOCKED',
} as const;

export type ENoticeResendResult = (typeof ENoticeResendResult)[keyof typeof ENoticeResendResult];

export interface INoticeResendOutcome {
  result: ENoticeResendResult;
  /** With `Failed`. */
  reason: ENoticeReason | null;
  /** With `Waiting`: sending is paused, as opposed to Lark being out of reach just now. */
  isPaused: boolean;
}

export interface INoticeResendBatchRequest {
  noticeIds: string[];
}

/** One press of "Gửi lại các dòng đã chọn" (UC-02 A2); the counts make the closing sentence. */
export interface INoticeResendBatch {
  id: string;
  total: number;
  isFinished: boolean;
  sent: number;
  failed: number;
  waiting: number;
  stopped: number;
  locked: number;
  /** Someone else sent them meanwhile. */
  skipped: number;
}

/**
 * FIN-04 "Tạm dừng gửi khi Lark lỗi chung", the warning on the home page of an administrator:
 * since when, why, and how many notices wait.
 */
export interface ILarkPauseWarning {
  since: string;
  reason: TNoticeGeneralReason;
  waitingCount: number;
}

/** How opening the record of a notice ended (FIN-04 "Mở bản ghi từ thông báo"). */
export const ENoticeOpening = {
  Open: 'OPEN',
  /** E7: the viewer may not see the record at any company. */
  Forbidden: 'FORBIDDEN',
  /** E8: the record is no longer there. */
  Gone: 'GONE',
} as const;

export type ENoticeOpening = (typeof ENoticeOpening)[keyof typeof ENoticeOpening];

/** `POST /notices/:id/opening`: where the button of a Lark message leads. */
export interface INoticeOpening {
  result: ENoticeOpening;
  /** With `Open`: the page of Finny to go to. */
  path: string | null;
  /** With `Open`: the company to work in first, when it is not the one the viewer works in. */
  switchTo: { id: string; name: string } | null;
  /** With `Gone`: what the record was, for "Không tìm thấy <loại bản ghi> <mã bản ghi>". */
  recordLabel: string | null;
}
