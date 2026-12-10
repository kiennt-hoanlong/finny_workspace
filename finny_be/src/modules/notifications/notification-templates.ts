import { z } from 'zod';
import { IMailMessage } from '../../mail/mail.service';
import {
  ENotificationKind,
  IPartnerCodeChangedControlNotice,
  IPartnerCodeChangeMisaReminderNotice,
  IPartnerCodeChangeNotice,
  IPartnerCodeChangeRejectedNotice,
  IPartnerCodeChangeReminderNotice,
  IPartnerMergedControlNotice,
  IPartnerMergeMisaReminderNotice,
  ITemporaryLockNotice,
  ITemporaryPasswordReissuedNotice,
} from './notification-kinds';

/**
 * What a notice says. `alert`, when set, is a line put first and marked apart: red in the HTML of
 * the mail (FIN-03 QT-13.7 b).
 */
type TMailContent = Pick<IMailMessage, 'subject' | 'text'> & { alert?: string };

const TIME_ZONE = 'Asia/Ho_Chi_Minh';

const partsOf = (moment: Date): Record<string, string> =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hourCycle: 'h23',
    })
      .formatToParts(moment)
      .map(({ type, value }) => [type, value]),
  );

/** `09:15`, in the time of the companies Finny serves. */
export const formatTime = (moment: Date): string => {
  const { hour, minute } = partsOf(moment);
  return `${hour}:${minute}`;
};

/** `09:15 05/01/2027`. */
export const formatDateTime = (moment: Date): string => {
  const { day, month, year } = partsOf(moment);
  return `${formatTime(moment)} ${day}/${month}/${year}`;
};

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** The texts are those of FIN-01 Bảng 3.3a and 3.3d, word for word. */
export const composeTemporaryPasswordMail = (password: string, validUntil: Date): TMailContent => ({
  subject: 'Finny: mật khẩu tạm',
  text: `Mật khẩu tạm của bạn là ${password}, dùng được đến ${formatDateTime(validUntil)}. Hãy đăng nhập và đổi mật khẩu trước giờ đó`,
});

const composeTemporaryLockMail = (notice: ITemporaryLockNotice): TMailContent => ({
  subject: 'Finny: tài khoản bị khóa tạm',
  text: `Tài khoản của bạn bị khóa tạm từ ${formatDateTime(new Date(notice.lockedAt))} đến ${formatTime(new Date(notice.lockedUntil))} với địa chỉ IP ${notice.ip}, sau ${notice.maxAttempts} lần nhập sai mật khẩu từ địa chỉ đó. Đăng nhập từ nơi khác và phiên đang mở không bị ảnh hưởng. Nếu không phải bạn nhập, hãy báo ngay Tổng giám đốc`,
});

const composeReissuedMail = (notice: ITemporaryPasswordReissuedNotice): TMailContent => ({
  subject: 'Finny: thông báo kiểm soát',
  text: `${notice.actor} vừa cấp lại mật khẩu tạm trên tài khoản của ${notice.accountName} lúc ${formatDateTime(new Date(notice.at))}. Hãy xem lại nếu việc này không theo chỉ đạo`,
});

const withLink = (text: string, link: string | null): string =>
  link === null ? text : `${text}: ${link}`;

/** FIN-03 QT-24.4 c, word for word but the company, which the request names in full. */
const composeCodeChangeTurnMail = (notice: IPartnerCodeChangeNotice): TMailContent => ({
  subject: 'Finny: yêu cầu đổi mã chờ bạn duyệt',
  text: withLink(
    `Có yêu cầu đổi mã ${notice.oldCode} thành ${notice.newCode} của ${notice.companyName} chờ bạn duyệt`,
    notice.link,
  ),
});

/** FIN-03 UC 4.10 4c. */
const composeCodeChangeReminderMail = (notice: IPartnerCodeChangeReminderNotice): TMailContent => ({
  subject: 'Finny: nhắc duyệt yêu cầu đổi mã',
  text: withLink(
    `Yêu cầu đổi mã ${notice.oldCode} thành ${notice.newCode} đã chờ duyệt ${notice.waitedDays} ngày. Hãy duyệt hoặc từ chối`,
    notice.link,
  ),
});

/** FIN-03 UC 4.10 4a: the submitter learns the outcome, with the reason. */
const composeCodeChangeRejectedMail = (notice: IPartnerCodeChangeRejectedNotice): TMailContent => ({
  subject: 'Finny: yêu cầu đổi mã bị từ chối',
  text: withLink(
    `Yêu cầu đổi mã ${notice.oldCode} thành ${notice.newCode} của ${notice.companyName} bị từ chối, mã giữ nguyên. Lý do: ${notice.reason}`,
    notice.link,
  ),
});

/**
 * FIN-03 QT-32 d: "Đã gộp DT00131 vào DT00125", and a line for each account moved. A merge of
 * partners whose tax codes or ID numbers differed is marked apart, in the subject and by a first
 * line, which says only that there is a verification note and links to the merge: the note is read
 * in Finny alone (QT-13.7 b, QT-32 c).
 */
const composePartnerMergedMail = (notice: IPartnerMergedControlNotice): TMailContent => ({
  subject:
    notice.identityMismatch === null
      ? 'Finny: thông báo kiểm soát, gộp đối tác'
      : 'Finny: thông báo kiểm soát, gộp đối tác [LỆCH DANH TÍNH]',
  ...(notice.identityMismatch === null
    ? {}
    : { alert: withLink('LỆCH DANH TÍNH. Có nội dung xác minh', notice.identityMismatch.link) }),
  text: [
    `Đã gộp ${notice.merged.code} vào ${notice.kept.code} (${notice.kept.name}). ` +
      `Đối tác bị gộp: ${notice.merged.name}. ` +
      `Người xác nhận: ${notice.actorName}, lúc ${formatDateTime(new Date(notice.mergedAt))}`,
    ...(notice.movedAccounts.length > 0 ? ['Tài khoản ngân hàng chuyển sang:'] : []),
    ...notice.movedAccounts.map(({ bank, lastDigits }) => `${bank}, số cuối ${lastDigits}`),
  ].join('\n'),
});

/** FIN-03 QT-32 b, c. */
const composePartnerCodeChangedMail = (notice: IPartnerCodeChangedControlNotice): TMailContent => ({
  subject: 'Finny: thông báo kiểm soát, đổi mã đối tác',
  text:
    `Đổi mã đối tác ${notice.oldCode} thành ${notice.newCode} (${notice.partnerName}) có hiệu lực, ` +
    `theo yêu cầu ở ${notice.companyName}. ` +
    `Người duyệt bước cuối: ${notice.actorName}, lúc ${formatDateTime(new Date(notice.changedAt))}`,
});

/** "Hoàn Long, Mindra", as QT-25 d names the companies. */
const joinCompanyNames = (names: readonly string[]): string => names.join(', ');

/** FIN-03 QT-13.7 c, word for word: "Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125". */
const composeMergeMisaReminderMail = (notice: IPartnerMergeMisaReminderNotice): TMailContent => ({
  subject: 'Finny: nhắc gộp đối tác bên MISA',
  text: withLink(
    `Nhớ gộp bên MISA của ${joinCompanyNames(notice.companyNames)}: ${notice.mergedCode} vào ${notice.keptCode}`,
    notice.link,
  ),
});

/** FIN-03 QT-25 d, word for word: "Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200". */
const composeCodeChangeMisaReminderMail = (
  notice: IPartnerCodeChangeMisaReminderNotice,
): TMailContent => ({
  subject: 'Finny: nhắc đổi mã đối tác bên MISA',
  text: withLink(
    `Nhớ đổi mã này bên MISA của ${joinCompanyNames(notice.companyNames)}: ${notice.oldCode} thành ${notice.newCode}`,
    notice.link,
  ),
});

const isoMoment = z.iso.datetime();

// What the database holds of a notice is read back as unknown JSON.
const lockNoticeSchema = z.object({
  email: z.string(),
  ip: z.string(),
  maxAttempts: z.number().int().positive(),
  lockedAt: isoMoment,
  lockedUntil: isoMoment,
}) satisfies z.ZodType<ITemporaryLockNotice>;

const reissuedNoticeSchema = z.object({
  actor: z.string(),
  accountName: z.string(),
  at: isoMoment,
}) satisfies z.ZodType<ITemporaryPasswordReissuedNotice>;

const codeChangeNoticeSchema = z.object({
  oldCode: z.string(),
  newCode: z.string(),
  companyName: z.string(),
  link: z.string().nullable(),
}) satisfies z.ZodType<IPartnerCodeChangeNotice>;

const codeChangeReminderNoticeSchema = codeChangeNoticeSchema.extend({
  waitedDays: z.number().int().positive(),
}) satisfies z.ZodType<IPartnerCodeChangeReminderNotice>;

const noticeRefSchema = z.object({ code: z.string(), name: z.string() });

const partnerMergedNoticeSchema = z.object({
  actorName: z.string(),
  mergedAt: isoMoment,
  merged: noticeRefSchema,
  kept: noticeRefSchema,
  movedAccounts: z.array(z.object({ bank: z.string(), lastDigits: z.string() })),
  // A notice stored before the mark existed carries none.
  identityMismatch: z.object({ link: z.string().nullable() }).nullable().default(null),
}) satisfies z.ZodType<IPartnerMergedControlNotice>;

const partnerCodeChangedNoticeSchema = z.object({
  actorName: z.string(),
  changedAt: isoMoment,
  oldCode: z.string(),
  newCode: z.string(),
  partnerName: z.string(),
  companyName: z.string(),
}) satisfies z.ZodType<IPartnerCodeChangedControlNotice>;

const codeChangeRejectedNoticeSchema = codeChangeNoticeSchema.extend({
  reason: z.string(),
}) satisfies z.ZodType<IPartnerCodeChangeRejectedNotice>;

const misaReminderNoticeSchema = z.object({
  companyNames: z.array(z.string()).min(1),
  link: z.string().nullable(),
});

const mergeMisaReminderNoticeSchema = misaReminderNoticeSchema.extend({
  mergedCode: z.string(),
  keptCode: z.string(),
}) satisfies z.ZodType<IPartnerMergeMisaReminderNotice>;

const codeChangeMisaReminderNoticeSchema = misaReminderNoticeSchema.extend({
  oldCode: z.string(),
  newCode: z.string(),
}) satisfies z.ZodType<IPartnerCodeChangeMisaReminderNotice>;

/**
 * The mail of a notice that is sent from what the database holds of it. Throws for a kind that
 * is never stored (a temporary password) and for a payload that does not fit its kind.
 */
export const composeStoredMail = (kind: string, payload: unknown): TMailContent => {
  switch (kind) {
    case ENotificationKind.TemporaryLock:
      return composeTemporaryLockMail(lockNoticeSchema.parse(payload));
    case ENotificationKind.TemporaryPasswordReissued:
      return composeReissuedMail(reissuedNoticeSchema.parse(payload));
    case ENotificationKind.PartnerCodeChangeTurn:
      return composeCodeChangeTurnMail(codeChangeNoticeSchema.parse(payload));
    case ENotificationKind.PartnerCodeChangeReminder:
      return composeCodeChangeReminderMail(codeChangeReminderNoticeSchema.parse(payload));
    case ENotificationKind.PartnerCodeChangeRejected:
      return composeCodeChangeRejectedMail(codeChangeRejectedNoticeSchema.parse(payload));
    case ENotificationKind.PartnerMergedControl:
      return composePartnerMergedMail(partnerMergedNoticeSchema.parse(payload));
    case ENotificationKind.PartnerCodeChangedControl:
      return composePartnerCodeChangedMail(partnerCodeChangedNoticeSchema.parse(payload));
    case ENotificationKind.PartnerMergeMisaReminder:
      return composeMergeMisaReminderMail(mergeMisaReminderNoticeSchema.parse(payload));
    case ENotificationKind.PartnerCodeChangeMisaReminder:
      return composeCodeChangeMisaReminderMail(codeChangeMisaReminderNoticeSchema.parse(payload));
    default:
      throw new Error(`A notice of kind "${kind}" cannot be sent from what is stored`);
  }
};

/** Each line of the text a line of the HTML too; the alert first, in red. */
const toHtml = (text: string): string => escapeHtml(text).replaceAll('\n', '<br>');

export const toMailMessage = (
  to: string,
  { subject, text, alert }: TMailContent,
): IMailMessage => ({
  to,
  subject,
  text: alert === undefined ? text : `${alert}\n${text}`,
  html:
    (alert === undefined ? '' : `<p style="color:red;font-weight:bold">${toHtml(alert)}</p>`) +
    `<p>${toHtml(text)}</p>`,
});
