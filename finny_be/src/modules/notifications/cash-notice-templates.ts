import { z } from 'zod';
import { formatDay } from '../../common/rules/calendar';
import { IMailMessage } from '../../mail/mail-transport';
import {
  ENotificationKind,
  IApprovalDecidedNotice,
  IApprovalReminderNotice,
  IApprovalRequestedNotice,
  ICashSourceChangedNotice,
  ICustodianAssignedNotice,
  ICustodianChangeExpiredNotice,
  ICustodianIneligibleNotice,
  ICustodianMaxBalanceNotice,
  ICustodianReleasedNotice,
  ICustodianRoleRemovedNotice,
} from './notification-kinds';

type TMailContent = Pick<IMailMessage, 'subject' | 'text'>;

const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
export const TASK_SUBJECT = 'Finny: việc cần xử lý';
const APPROVAL_SUBJECT = 'Finny: yêu cầu xác nhận';

const isoMoment = z.iso.datetime();
const calendarDay = z.iso.date();

const requestedSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  request: z.string(),
}) satisfies z.ZodType<IApprovalRequestedNotice>;

const reminderSchema = z.object({
  request: z.string(),
  since: isoMoment,
}) satisfies z.ZodType<IApprovalReminderNotice>;

const decidedSchema = z.object({
  decider: z.string(),
  request: z.string(),
  isApproved: z.boolean(),
  at: isoMoment,
}) satisfies z.ZodType<IApprovalDecidedNotice>;

const changedSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  sourceCode: z.string(),
  companyName: z.string(),
  isMaxBalanceOnly: z.boolean(),
}) satisfies z.ZodType<ICashSourceChangedNotice>;

const assignedSchema = z.object({
  sourceCode: z.string(),
  companyName: z.string(),
  fromDay: calendarDay,
  canViewCatalog: z.boolean(),
}) satisfies z.ZodType<ICustodianAssignedNotice>;

const releasedSchema = z.object({
  sourceCode: z.string(),
  companyName: z.string(),
  fromDay: calendarDay,
}) satisfies z.ZodType<ICustodianReleasedNotice>;

const changeExpiredSchema = z.object({
  sourceCode: z.string(),
  companyName: z.string(),
  at: isoMoment,
}) satisfies z.ZodType<ICustodianChangeExpiredNotice>;

const maxBalanceSchema = z.object({
  sourceCode: z.string(),
  companyName: z.string(),
  canViewCatalog: z.boolean(),
}) satisfies z.ZodType<ICustodianMaxBalanceNotice>;

const roleRemovedSchema = z.object({
  person: z.string(),
  roleName: z.string(),
  sources: z.array(z.string()),
}) satisfies z.ZodType<ICustodianRoleRemovedNotice>;

const ineligibleSchema = z.object({
  person: z.string(),
  sources: z.array(z.string()),
  isNobodyLeft: z.boolean(),
}) satisfies z.ZodType<ICustodianIneligibleNotice>;

const dayOf = (moment: string, formatDateTime: (moment: Date) => string): string =>
  formatDateTime(new Date(moment)).split(' ')[1] ?? '';

const composeDecided = (
  notice: IApprovalDecidedNotice,
  formatDateTime: (moment: Date) => string,
): TMailContent => ({
  subject: 'Finny: kết quả yêu cầu xác nhận',
  text: notice.isApproved
    ? `${notice.decider} đã xác nhận yêu cầu ${notice.request}. Hãy mở yêu cầu để xem chi tiết`
    : `${notice.decider} đã từ chối yêu cầu ${notice.request} lúc ${formatDateTime(new Date(notice.at))}. Mở Finny để xem lý do`,
});

const composeChanged = (
  notice: ICashSourceChangedNotice,
  formatDateTime: (moment: Date) => string,
): TMailContent => {
  const what = notice.isMaxBalanceOnly
    ? `đổi mức tồn quỹ tối đa của quỹ ${notice.sourceCode} của ${notice.companyName}`
    : `sửa nguồn tiền ${notice.sourceCode} của ${notice.companyName}`;
  const look = notice.isMaxBalanceOnly ? 'xem mức mới' : 'xem thay đổi';
  return {
    subject: CONTROL_SUBJECT,
    text: `${notice.actor} vừa ${what} lúc ${formatDateTime(new Date(notice.at))}. Mở Finny để ${look}. Hãy xem lại nếu việc này không theo chỉ đạo`,
  };
};

const composeIneligible = (notice: ICustodianIneligibleNotice): TMailContent => {
  const held = `${notice.person} (Người giữ quỹ) không còn đủ điều kiện giữ quỹ của: ${notice.sources.join(', ')}`;
  return {
    subject: TASK_SUBJECT,
    text: notice.isNobodyLeft
      ? `${held} và không còn ai đổi được người giữ quỹ. Hãy giao vai trò Kế toán cho người thay rồi đổi người giữ quỹ ở màn hình Nguồn tiền`
      : `${held}. Hãy chọn người giữ quỹ khác ở màn hình Nguồn tiền`,
  };
};

/**
 * The notices of cash sources and of changes waiting for the CEO: FIN-21 Bảng 3.1 dòng 1, 2, 8,
 * FIN-02 Bảng 3.1 dòng 11, 20 to 22, 28, FIN-01 Bảng 3.3c dòng 3, 4. None names an amount or quotes
 * what a user typed (FIN-02 QT-84 d). Lark notices go by email until Lark is connected.
 */
export const composeCashMail = (
  kind: string,
  payload: unknown,
  formatDateTime: (moment: Date) => string,
): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.ApprovalRequestedControl: {
      const notice = requestedSchema.parse(payload);
      return {
        subject: CONTROL_SUBJECT,
        text: `${notice.actor} vừa gửi yêu cầu ${notice.request} lúc ${formatDateTime(new Date(notice.at))}. Mở Finny để xem lý do. Hãy xác nhận hoặc từ chối`,
      };
    }
    case ENotificationKind.ApprovalReminderControl: {
      const notice = reminderSchema.parse(payload);
      return {
        subject: CONTROL_SUBJECT,
        text: `Yêu cầu ${notice.request} đang chờ Tổng giám đốc xác nhận từ ngày ${dayOf(notice.since, formatDateTime)}. Hãy xác nhận hoặc từ chối`,
      };
    }
    case ENotificationKind.ApprovalDecided:
      return composeDecided(decidedSchema.parse(payload), formatDateTime);
    case ENotificationKind.CashSourceChangedControl:
      return composeChanged(changedSchema.parse(payload), formatDateTime);
    case ENotificationKind.CashSourceCustodianAssigned: {
      const notice = assignedSchema.parse(payload);
      const next = notice.canViewCatalog
        ? 'Hãy mở Finny để xem mức tồn quỹ tối đa'
        : 'Hãy hỏi Kế toán trưởng mức tồn quỹ tối đa';
      return {
        subject: TASK_SUBJECT,
        text: `Bạn được giao giữ quỹ ${notice.sourceCode} của ${notice.companyName} từ ${formatDay(notice.fromDay)}. ${next}`,
      };
    }
    case ENotificationKind.CashSourceCustodianReleased: {
      const notice = releasedSchema.parse(payload);
      return {
        subject: TASK_SUBJECT,
        text: `Quỹ ${notice.sourceCode} của ${notice.companyName} đã giao cho người giữ quỹ mới từ ${formatDay(notice.fromDay)}. Hãy bàn giao quỹ`,
      };
    }
    case ENotificationKind.CashSourceCustodianChangeExpired: {
      const notice = changeExpiredSchema.parse(payload);
      return {
        subject: APPROVAL_SUBJECT,
        text: `Đề nghị đổi người giữ quỹ ${notice.sourceCode} của ${notice.companyName} đã hết hiệu lực vì quỹ vừa được ngừng dùng lúc ${formatDateTime(new Date(notice.at))}. Quỹ giữ nguyên người giữ quỹ cũ`,
      };
    }
    case ENotificationKind.CashSourceMaxBalanceChanged: {
      const notice = maxBalanceSchema.parse(payload);
      const next = notice.canViewCatalog
        ? 'Hãy mở Finny để xem mức mới'
        : 'Hãy hỏi Kế toán trưởng mức mới';
      return {
        subject: TASK_SUBJECT,
        text: `Mức tồn quỹ tối đa của quỹ ${notice.sourceCode} của ${notice.companyName} vừa được đổi. ${next}`,
      };
    }
    case ENotificationKind.CustodianRoleRemoved: {
      const notice = roleRemovedSchema.parse(payload);
      return {
        subject: TASK_SUBJECT,
        text: `${notice.person} (Người giữ quỹ) vừa bị gỡ vai trò ${notice.roleName} nên không còn đủ điều kiện giữ quỹ của: ${notice.sources.join(', ')}. Hãy báo kế toán trưởng đổi người giữ quỹ`,
      };
    }
    case ENotificationKind.CustodianIneligible:
      return composeIneligible(ineligibleSchema.parse(payload));
    default:
      return null;
  }
};
