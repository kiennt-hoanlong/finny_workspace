import { z } from 'zod';
import { IMailMessage } from '../../mail/mail.service';
import {
  ECompanyOfficer,
  ENotificationKind,
  IAccountChangeNotice,
  IAccountCreatedNotice,
  IAccountLockedNotice,
  ICompanyNotice,
  ICompanyOfficersNotice,
  IControlNotice,
  IDepartmentHeadRemovedNotice,
  IDepartmentHeadSetNotice,
  IEmailChangedControlNotice,
  IEmailChangedNotice,
  IEmergencyLockNotice,
  INameChangedNotice,
  TCompanyOfficer,
  TOfficerChange,
  IRoleCellsNotice,
  IRoleRenamedNotice,
  IPasswordChangedNotice,
  IRoleAssignedNotice,
  ITemporaryLockNotice,
} from './notification-kinds';

type TMailContent = Pick<IMailMessage, 'subject' | 'text'>;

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

const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';

/** Every control notice names who acted, says what, when, and ends the same way. */
const composeControlMail = (notice: IControlNotice, what: string): TMailContent => ({
  subject: CONTROL_SUBJECT,
  text: `${notice.actor} vừa ${what} lúc ${formatDateTime(new Date(notice.at))}. Hãy xem lại nếu việc này không theo chỉ đạo`,
});

const composeEmergencyLockMail = (notice: IEmergencyLockNotice): TMailContent => {
  const lost = notice.companiesWithoutAdministrator;
  const consequence =
    lost.length > 0 ? ` ${lost.join(', ')} không còn quản trị viên đang hoạt động.` : '';
  return {
    subject: CONTROL_SUBJECT,
    text: `${notice.actor} vừa khóa khẩn tài khoản quản trị viên ${notice.accountName} lúc ${formatDateTime(new Date(notice.at))}.${consequence} Hãy ký văn bản giao quyền quản trị nếu cần người thay`,
  };
};

const composePasswordChangedMail = (notice: IPasswordChangedNotice): TMailContent => ({
  subject: 'Finny: mật khẩu đã đổi',
  text: `Mật khẩu Finny của bạn vừa được đổi lúc ${formatDateTime(new Date(notice.at))}. Nếu không phải bạn đổi, hãy báo ngay Tổng giám đốc`,
});

const composeEmailChangedMail = (notice: IEmailChangedNotice): TMailContent => ({
  subject: 'Finny: email đăng nhập đã đổi',
  text: `Quản trị viên vừa đổi email đăng nhập Finny của bạn từ ${notice.oldEmail} sang ${notice.newEmail} lúc ${formatDateTime(new Date(notice.at))}. Nếu bạn không yêu cầu việc này, hãy báo ngay Tổng giám đốc`,
});

const composeAccountLockedMail = (notice: IAccountLockedNotice): TMailContent => ({
  subject: 'Finny: tài khoản đã khóa',
  text: `Tài khoản Finny của bạn đã bị ${notice.isEmergency ? 'Tổng giám đốc khóa khẩn' : 'khóa'} lúc ${formatDateTime(new Date(notice.at))}. Nếu bạn không biết lý do, hãy liên hệ quản trị viên`,
});

const OFFICER_TITLES: Readonly<Record<TCompanyOfficer, string>> = {
  [ECompanyOfficer.ChiefAccountant]: 'kế toán trưởng',
  [ECompanyOfficer.LegalRepresentative]: 'người đại diện theo pháp luật',
};

/** Bảng 3.3a writes an empty officer as "trống". */
const describeOfficerChange = (companyName: string, change: TOfficerChange): string =>
  `đổi ${OFFICER_TITLES[change.kind]} của ${companyName} từ ${change.from ?? 'trống'} sang ${change.to ?? 'trống'}`;

const isoMoment = z.iso.datetime();

// What the database holds of a notice is read back as unknown JSON.
const lockNoticeSchema = z.object({
  email: z.string(),
  ip: z.string(),
  maxAttempts: z.number().int().positive(),
  lockedAt: isoMoment,
  lockedUntil: isoMoment,
}) satisfies z.ZodType<ITemporaryLockNotice>;

const accountChangeSchema = z.object({
  actor: z.string(),
  accountName: z.string(),
  at: isoMoment,
}) satisfies z.ZodType<IAccountChangeNotice>;

const accountCreatedSchema = accountChangeSchema.extend({
  email: z.string(),
}) satisfies z.ZodType<IAccountCreatedNotice>;

const emailChangedControlSchema = accountChangeSchema.extend({
  oldEmail: z.string(),
  newEmail: z.string(),
}) satisfies z.ZodType<IEmailChangedControlNotice>;

const nameChangedSchema = accountChangeSchema.extend({
  newName: z.string(),
}) satisfies z.ZodType<INameChangedNotice>;

const emergencyLockSchema = accountChangeSchema.extend({
  companiesWithoutAdministrator: z.array(z.string()),
}) satisfies z.ZodType<IEmergencyLockNotice>;

const passwordChangedNoticeSchema = z.object({
  at: isoMoment,
}) satisfies z.ZodType<IPasswordChangedNotice>;

const emailChangedSchema = z.object({
  oldEmail: z.string(),
  newEmail: z.string(),
  at: isoMoment,
  sendTo: z.string(),
}) satisfies z.ZodType<IEmailChangedNotice>;

const accountLockedSchema = z.object({
  at: isoMoment,
  isEmergency: z.boolean(),
}) satisfies z.ZodType<IAccountLockedNotice>;

const roleAssignedSchema = accountChangeSchema.extend({
  roleName: z.string(),
  companyName: z.string(),
}) satisfies z.ZodType<IRoleAssignedNotice>;

const companyNoticeSchema = z.object({
  actor: z.string(),
  companyName: z.string(),
  at: isoMoment,
}) satisfies z.ZodType<ICompanyNotice>;

const companyOfficersSchema = companyNoticeSchema.extend({
  changes: z
    .array(
      z.object({
        kind: z.enum(ECompanyOfficer),
        from: z.string().nullable(),
        to: z.string().nullable(),
      }),
    )
    .min(1),
}) satisfies z.ZodType<ICompanyOfficersNotice>;

const departmentHeadRemovedSchema = companyNoticeSchema.extend({
  departmentName: z.string(),
}) satisfies z.ZodType<IDepartmentHeadRemovedNotice>;

const departmentHeadSetSchema = departmentHeadRemovedSchema.extend({
  headName: z.string(),
}) satisfies z.ZodType<IDepartmentHeadSetNotice>;

/** The control notices about a company or a department (FIN-01 UC 4.6, 4.7). */
const composeOrganisationControlMail = (kind: string, payload: unknown): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.RoleAssignedControl: {
      const notice = roleAssignedSchema.parse(payload);
      return composeControlMail(
        notice,
        `gán vai trò ${notice.roleName} cho ${notice.accountName} tại ${notice.companyName}`,
      );
    }
    case ENotificationKind.DualRolesAllowedControl: {
      const notice = companyNoticeSchema.parse(payload);
      return composeControlMail(notice, `đánh dấu Được kiêm nhiệm cho ${notice.companyName}`);
    }
    case ENotificationKind.CompanyOfficersChangedControl: {
      const notice = companyOfficersSchema.parse(payload);
      const what = notice.changes
        .map((change) => describeOfficerChange(notice.companyName, change))
        .join(', ');
      return composeControlMail(notice, what);
    }
    case ENotificationKind.CompanyDeactivatedControl: {
      const notice = companyNoticeSchema.parse(payload);
      return composeControlMail(notice, `ngừng hoạt động pháp nhân ${notice.companyName}`);
    }
    case ENotificationKind.CompanyReactivatedControl: {
      const notice = companyNoticeSchema.parse(payload);
      return composeControlMail(notice, `hoạt động lại pháp nhân ${notice.companyName}`);
    }
    case ENotificationKind.DepartmentHeadSetControl: {
      const notice = departmentHeadSetSchema.parse(payload);
      return composeControlMail(
        notice,
        `đặt ${notice.headName} làm trưởng phòng ${notice.departmentName} tại ${notice.companyName}`,
      );
    }
    case ENotificationKind.DepartmentHeadRemovedControl: {
      const notice = departmentHeadRemovedSchema.parse(payload);
      return composeControlMail(
        notice,
        `bỏ trưởng phòng của ${notice.departmentName} tại ${notice.companyName}`,
      );
    }
    default:
      return null;
  }
};

const composeAccountControlMail = (kind: string, payload: unknown): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.TemporaryPasswordReissued: {
      const notice = accountChangeSchema.parse(payload);
      return composeControlMail(
        notice,
        `cấp lại mật khẩu tạm trên tài khoản của ${notice.accountName}`,
      );
    }
    case ENotificationKind.AccountCreated: {
      const notice = accountCreatedSchema.parse(payload);
      return composeControlMail(notice, `tạo tài khoản ${notice.email} cho ${notice.accountName}`);
    }
    case ENotificationKind.EmailChangedControl: {
      const notice = emailChangedControlSchema.parse(payload);
      return composeControlMail(
        notice,
        `đổi email của ${notice.accountName} từ ${notice.oldEmail} sang ${notice.newEmail}`,
      );
    }
    case ENotificationKind.AccountLockedControl: {
      const notice = accountChangeSchema.parse(payload);
      return composeControlMail(notice, `khóa tài khoản của ${notice.accountName}`);
    }
    case ENotificationKind.AccountUnlockedControl: {
      const notice = accountChangeSchema.parse(payload);
      return composeControlMail(notice, `mở khóa tài khoản của ${notice.accountName}`);
    }
    case ENotificationKind.TemporaryLockRemovedControl: {
      const notice = accountChangeSchema.parse(payload);
      return composeControlMail(notice, `gỡ khóa tạm trên tài khoản của ${notice.accountName}`);
    }
    case ENotificationKind.NameChangedControl: {
      const notice = nameChangedSchema.parse(payload);
      return composeControlMail(
        notice,
        `đổi họ tên của ${notice.accountName} thành ${notice.newName}`,
      );
    }
    case ENotificationKind.EmergencyLockControl:
      return composeEmergencyLockMail(emergencyLockSchema.parse(payload));
    default:
      return null;
  }
};

const roleCellsSchema = z.object({
  actor: z.string(),
  roleName: z.string(),
  cells: z.array(z.object({ module: z.string(), action: z.string() })).min(1),
  at: isoMoment,
}) satisfies z.ZodType<IRoleCellsNotice>;

const roleRenamedSchema = z.object({
  actor: z.string(),
  originalName: z.string(),
  oldName: z.string(),
  newName: z.string(),
  at: isoMoment,
}) satisfies z.ZodType<IRoleRenamedNotice>;

/** How a mail names an action of the matrix (FIN-01 QT-29). */
const ACTION_LABELS: Readonly<Record<string, string>> = {
  view: 'Xem',
  create: 'Tạo',
  update: 'Sửa',
  delete: 'Xóa',
  export: 'Xuất dữ liệu',
  post: 'Ghi sổ',
  unpost: 'Bỏ ghi sổ',
  lock_period: 'Khóa kỳ',
  reopen: 'Mở lại',
  change_policy: 'Đổi chính sách',
  confirm_difference: 'Xác nhận chênh lệch',
};

/** The control notices about roles and the matrix (FIN-01 UC 4.9, 4.11, 4.12). */
const composeRoleControlMail = (kind: string, payload: unknown): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.RoleRemovedControl: {
      const notice = roleAssignedSchema.parse(payload);
      return composeControlMail(
        notice,
        `gỡ vai trò ${notice.roleName} của ${notice.accountName} tại ${notice.companyName}`,
      );
    }
    case ENotificationKind.RoleCellsSwitchedOnControl: {
      const notice = roleCellsSchema.parse(payload);
      const cells = notice.cells
        .map(({ module, action }) => `${ACTION_LABELS[action] ?? action} ở ${module}`)
        .join(', ');
      return composeControlMail(notice, `bật quyền ${cells} cho vai trò ${notice.roleName}`);
    }
    case ENotificationKind.RoleRenamedControl: {
      const notice = roleRenamedSchema.parse(payload);
      return composeControlMail(
        notice,
        `đổi tên vai trò ${notice.originalName} từ ${notice.oldName} sang ${notice.newName}`,
      );
    }
    case ENotificationKind.SessionEndedControl: {
      const notice = accountChangeSchema.parse(payload);
      return composeControlMail(notice, `kết thúc phiên đăng nhập của ${notice.accountName}`);
    }
    default:
      return null;
  }
};

const composeSecurityMail = (kind: string, payload: unknown): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.TemporaryLock:
      return composeTemporaryLockMail(lockNoticeSchema.parse(payload));
    case ENotificationKind.PasswordChanged:
      return composePasswordChangedMail(passwordChangedNoticeSchema.parse(payload));
    case ENotificationKind.EmailChanged:
      return composeEmailChangedMail(emailChangedSchema.parse(payload));
    case ENotificationKind.AccountLocked:
      return composeAccountLockedMail(accountLockedSchema.parse(payload));
    default:
      return null;
  }
};

/**
 * The mail of a notice that is sent from what the database holds of it. Throws for a kind that
 * is never stored (a temporary password) and for a payload that does not fit its kind.
 */
export const composeStoredMail = (kind: string, payload: unknown): TMailContent => {
  const content =
    composeSecurityMail(kind, payload) ??
    composeAccountControlMail(kind, payload) ??
    composeRoleControlMail(kind, payload) ??
    composeOrganisationControlMail(kind, payload);
  if (!content) {
    throw new Error(`A notice of kind "${kind}" cannot be sent from what is stored`);
  }
  return content;
};

/**
 * The address a stored notice names for itself, when it must not go to the recipient's current
 * one: the mail about a changed email also goes to the address that was just replaced.
 */
export const findStoredAddress = (kind: string, payload: unknown): string | null =>
  kind === ENotificationKind.EmailChanged ? emailChangedSchema.parse(payload).sendTo : null;

export const toMailMessage = (to: string, { subject, text }: TMailContent): IMailMessage => ({
  to,
  subject,
  text,
  html: `<p>${escapeHtml(text)}</p>`,
});
