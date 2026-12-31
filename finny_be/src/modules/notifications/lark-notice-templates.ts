import { cleanNoticeText, ENoticeReason } from '@finny/shared';
import { z } from 'zod';
import { INoticeContent } from './notice-content';
import {
  ELarkLinkChange,
  ENoticeFailedAdvice,
  ENotificationKind,
  ILarkLinkChangedNotice,
  ILarkLinkConfirmedNotice,
  ILarkLinkEndedNotice,
  INoticeFailedNotice,
} from './notification-kinds';

type TMailContent = Pick<INoticeContent, 'subject' | 'text'>;

const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';

const isoMoment = z.iso.datetime();

const linkChangedSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  change: z.enum(ELarkLinkChange),
  accountName: z.string(),
  oldLarkName: z.string(),
  newLarkName: z.string().nullable(),
}) satisfies z.ZodType<ILarkLinkChangedNotice>;

const linkEndedSchema = z.object({
  accountName: z.string(),
  at: isoMoment,
  isDirector: z.boolean(),
}) satisfies z.ZodType<ILarkLinkEndedNotice>;

const linkConfirmedSchema = z.object({
  accountName: z.string(),
}) satisfies z.ZodType<ILarkLinkConfirmedNotice>;

const noticeFailedSchema = z.object({
  title: z.string().nullable(),
  recipientLabel: z.string(),
  companyName: z.string().nullable(),
  at: isoMoment,
  reason: z.string(),
  advice: z.enum(ENoticeFailedAdvice),
}) satisfies z.ZodType<INoticeFailedNotice>;

/**
 * FIN-04 "Lý do gửi lỗi": the fixed sentence of each reason, word for word. The screen has the
 * same sentences in its locale files; here they go into the notice an administrator receives.
 */
export const NOTICE_REASON_TEXT: Readonly<Record<ENoticeReason, string>> = {
  [ENoticeReason.RecipientNotFound]: 'Không tìm thấy tài khoản Lark của người nhận',
  [ENoticeReason.RecipientOutOfScope]: 'Người nhận ngoài phạm vi dùng ứng dụng Finny trên Lark',
  [ENoticeReason.MessagingRefused]: 'Lark không cho nhắn tới người nhận',
  [ENoticeReason.InvalidContent]: 'Nội dung thông báo không hợp lệ hoặc quá dài',
  [ENoticeReason.Rejected]: 'Lark từ chối gửi',
  [ENoticeReason.LinkedToOtherUser]:
    'Tài khoản Lark của người nhận đang liên kết với người dùng khác',
  [ENoticeReason.DeliveryUnknown]: 'Chưa rõ tin đã tới chưa',
  [ENoticeReason.WaitedTooLong]: 'Chờ gửi quá 24 giờ',
  [ENoticeReason.LarkSilent]: 'Lark không phản hồi',
  [ENoticeReason.LarkBadCredentials]: 'Khóa truy cập Lark không đúng',
  [ENoticeReason.LarkMissingPermission]: 'Ứng dụng Finny trên Lark thiếu quyền gửi tin',
  [ENoticeReason.LarkNotConfigured]: 'Chưa có kết nối Lark',
  [ENoticeReason.LarkUnreachable]: 'Không kết nối được Lark',
  [ENoticeReason.RecipientLocked]: 'Người nhận đang Đã khóa',
  [ENoticeReason.RecipientGone]: 'Người nhận đã nghỉ việc hoặc Đã khóa quá 14 ngày',
};

const reasonTextOf = (reason: string): string =>
  (NOTICE_REASON_TEXT as Readonly<Record<string, string>>)[reason] ??
  NOTICE_REASON_TEXT[ENoticeReason.Rejected];

/** The reasons that point at the Lark account of the person, not at Lark or at the notice. */
const ACCOUNT_REASONS: readonly string[] = [
  ENoticeReason.RecipientNotFound,
  ENoticeReason.LinkedToOtherUser,
];

/** Dòng 6, word for word. The names are display names: no email, no Lark id. */
const composeLinkChangedMail = (
  notice: ILarkLinkChangedNotice,
  formatDateTime: (moment: Date) => string,
): TMailContent => {
  const account = cleanNoticeText(notice.accountName);
  const what: Record<ILarkLinkChangedNotice['change'], string> = {
    [ELarkLinkChange.Changed]: `đổi liên kết tài khoản Lark của mình từ tài khoản Lark của ${cleanNoticeText(notice.oldLarkName)} sang tài khoản Lark của ${cleanNoticeText(notice.newLarkName ?? '')}`,
    [ELarkLinkChange.UnlinkedBySelf]: 'gỡ liên kết tài khoản Lark của mình',
    [ELarkLinkChange.UnlinkedByAdmin]: `gỡ liên kết tài khoản Lark của ${account}`,
  };
  return {
    subject: CONTROL_SUBJECT,
    text: `${cleanNoticeText(notice.actor)} vừa ${what[notice.change]} lúc ${formatDateTime(new Date(notice.at))}. Hãy xem lại nếu việc này không theo chỉ đạo`,
  };
};

/** Dòng 7, word for word. */
const composeLinkEndedMail = (
  notice: ILarkLinkEndedNotice,
  formatDateTime: (moment: Date) => string,
): TMailContent => ({
  subject: 'Finny: liên kết tài khoản Lark đã đổi',
  text: `Tài khoản Lark này vừa được gỡ khỏi tài khoản Finny của ${cleanNoticeText(notice.accountName)} lúc ${formatDateTime(new Date(notice.at))}. Nếu không phải bạn làm, hãy báo ngay ${notice.isDirector ? 'quản trị viên' : 'Tổng giám đốc'}`,
});

/** Dòng 11, word for word. */
const composeLinkConfirmedMail = (notice: ILarkLinkConfirmedNotice): TMailContent => ({
  subject: 'Finny: tài khoản Lark vừa được liên kết',
  text: `Tài khoản Lark này vừa được liên kết với Finny của ${cleanNoticeText(notice.accountName)}. Không phải bạn? Hãy báo quản trị viên`,
});

/** How the notice ends when Lark answered with a reason. */
const adviseAfterRefusal = ({
  title,
  recipientLabel: label,
  companyName,
  reason,
  advice,
}: INoticeFailedNotice): string => {
  if (title === null) {
    return `Hãy báo ${label} xử lý nguyên nhân ở trên`;
  }
  if (advice === ENoticeFailedAdvice.TellRecipient) {
    return ACCOUNT_REASONS.includes(reason)
      ? `Hãy báo ${label} kiểm tra tài khoản Lark của ${label}`
      : `Hãy báo ${label} xử lý nguyên nhân ở trên`;
  }
  if (advice === ENoticeFailedAdvice.AppointAdministrator && companyName !== null) {
    return `${companyName} chưa có quản trị viên. Hãy gán vai trò Quản trị ở ${companyName} cho một người để gửi lại thông báo`;
  }
  return 'Hãy mở Thông báo đã gửi, xử lý nguyên nhân rồi gửi lại';
};

/** How it ends when nobody knows whether the message arrived. */
const adviseAfterSilence = ({
  title,
  recipientLabel: label,
  companyName,
  advice,
}: INoticeFailedNotice): string => {
  if (title === null || advice === ENoticeFailedAdvice.TellRecipient) {
    return `Hãy hỏi ${label} đã có tin chưa`;
  }
  if (advice === ENoticeFailedAdvice.AppointAdministrator && companyName !== null) {
    return `Hãy hỏi ${label}. ${companyName} chưa có quản trị viên, chưa có tin thì gán vai trò Quản trị ở ${companyName} cho một người để gửi lại`;
  }
  return `Hãy hỏi ${label}, chưa có tin thì mở Thông báo đã gửi và gửi lại`;
};

/**
 * Dòng 9 and "Câu của tin báo quản trị viên theo trường hợp", word for word. A notice whose
 * title must stay hidden (a balance reconciliation with differences, FIN-13) is "Một thông báo".
 */
const composeNoticeFailedMail = (
  notice: INoticeFailedNotice,
  formatDateTime: (moment: Date) => string,
): TMailContent => {
  const { title, recipientLabel: label, companyName, reason } = notice;
  const isUnknown = reason === ENoticeReason.DeliveryUnknown;
  const what = title === null ? 'Một thông báo' : `Thông báo Finny: ${title}`;
  const whom = companyName === null ? label : `${label} của ${companyName}`;
  const opening = `${what} gửi ${whom} lúc ${formatDateTime(new Date(notice.at))}`;
  return isUnknown
    ? {
        subject: `Chưa rõ thông báo đã tới ${label} chưa`,
        text: `${opening} chưa rõ đã tới qua Lark chưa. ${adviseAfterSilence(notice)}`,
      }
    : {
        subject: `Không gửi được thông báo cho ${label}`,
        text: `${opening} không tới được qua Lark. Lark: ${reasonTextOf(reason)}. ${adviseAfterRefusal(notice)}`,
      };
};

/** The notices FIN-04 sends itself ("Tin do FIN-04 gửi"); `null` for any other kind. */
export const composeLarkMail = (
  kind: string,
  payload: unknown,
  formatDateTime: (moment: Date) => string,
): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.LarkLinkChangedControl:
      return composeLinkChangedMail(linkChangedSchema.parse(payload), formatDateTime);
    case ENotificationKind.LarkLinkEnded:
      return composeLinkEndedMail(linkEndedSchema.parse(payload), formatDateTime);
    case ENotificationKind.LarkLinkConfirmed:
      return composeLinkConfirmedMail(linkConfirmedSchema.parse(payload));
    case ENotificationKind.NoticeFailed:
      return composeNoticeFailedMail(noticeFailedSchema.parse(payload), formatDateTime);
    default:
      return null;
  }
};
