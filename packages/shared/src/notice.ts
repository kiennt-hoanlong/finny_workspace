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
