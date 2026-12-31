import { EManualControlLevel } from '@finny/shared';
import { z } from 'zod';
import { EAdminCommandJob, TAdminCommandJob } from '../../common/rules/admin-command-job';
import { formatDay } from '../../common/rules/calendar';
import { IMailMessage } from '../../mail/mail-transport';
import { composeCashMail, TASK_SUBJECT } from './cash-notice-templates';
import { composeEmployeeMail, findEmployeeMailAddress } from './employee-notice-templates';
import { composeLedgerMail } from './ledger-notice-templates';
import {
  ECompanyOfficer,
  ENotificationKind,
  IAccountChangeNotice,
  IAccountCreatedNotice,
  IAccountLockedNotice,
  IAdminCommandNotice,
  ICompanyNotice,
  ICompanyOfficersNotice,
  IControlNotice,
  IDepartmentHeadRemovedNotice,
  IDepartmentHeadSetNotice,
  IDepartmentHeadWithoutRoleNotice,
  IDepartmentHrFlagRemovedNotice,
  IDepartmentHrFlagSetNotice,
  IDualRoleEvidenceNotice,
  IEmailChangedControlNotice,
  IEmailChangedNotice,
  IEmergencyLockNotice,
  IFsIssuedOnFilledNotice,
  INameChangedNotice,
  TCompanyOfficer,
  TOfficerChange,
  IRoleCellsNotice,
  IRoleRenamedNotice,
  IPasswordChangedNotice,
  IRoleAssignedNotice,
  IAccountControlLevelChangedNotice,
  IPartnerBankAccountControlNotice,
  IPartnerCodeChangedControlNotice,
  IPartnerCodeChangeMisaReminderNotice,
  IPartnerCodeChangeNotice,
  IPartnerCodeChangeRejectedNotice,
  IPartnerCodeChangeReminderNotice,
  IPartnerMergedControlNotice,
  IPartnerMergeMisaReminderNotice,
  IRepeatedWrongPasswordsNotice,
  ITemporaryLockNotice,
} from './notification-kinds';
import { composePeriodMail } from './period-notice-templates';
import { composePolicyMail } from './policy-notice-templates';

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

/**
 * The texts are those of FIN-01 Bảng 3.3a and 3.3d, word for word. `loginUrl` is `null` when the
 * address of the web application is not set: the mail then names no address.
 */
export const composeTemporaryPasswordMail = (
  password: string,
  validUntil: Date,
  loginUrl: string | null,
): TMailContent => ({
  subject: 'Finny: mật khẩu tạm',
  text: `Mật khẩu tạm của bạn là ${password}, dùng được đến ${formatDateTime(validUntil)}. Hãy đăng nhập ${loginUrl === null ? '' : `Finny tại ${loginUrl} `}và đổi mật khẩu trước giờ đó`,
});

const composeTemporaryLockMail = (notice: ITemporaryLockNotice): TMailContent => ({
  subject: 'Finny: tài khoản bị khóa tạm',
  text: `Tài khoản của bạn bị khóa tạm từ ${formatDateTime(new Date(notice.lockedAt))} đến ${formatTime(new Date(notice.lockedUntil))} với địa chỉ IP ${notice.ip}, sau ${notice.maxAttempts} lần nhập sai mật khẩu từ địa chỉ đó. Đăng nhập từ nơi khác và phiên đang mở không bị ảnh hưởng. Nếu không phải bạn nhập, hãy báo ngay Tổng giám đốc`,
});

const composeRepeatedWrongPasswordsMail = ({
  failures,
  addresses,
}: IRepeatedWrongPasswordsNotice): TMailContent => ({
  subject: 'Finny: nhiều lần nhập sai mật khẩu',
  text: `Email đăng nhập của bạn bị nhập sai mật khẩu ${failures} lần trong 1 giờ qua, từ ${addresses} địa chỉ IP. Tài khoản không bị khóa. Nếu không phải bạn nhập, hãy báo ngay Tổng giám đốc`,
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

/** What each job of the administration command did, as Bảng 3.3a words it. */
const describeAdminCommand: Record<TAdminCommandJob, (notice: IAdminCommandNotice) => string> = {
  [EAdminCommandJob.Unlock]: ({ accountName, companyNames }) =>
    `mở khóa tài khoản của ${accountName} tại ${companyNames.join(', ')}`,
  [EAdminCommandJob.ReissuePassword]: ({ accountName, companyNames }) =>
    `cấp lại mật khẩu tạm cho ${accountName} tại ${companyNames.join(', ')}`,
  [EAdminCommandJob.GrantAdmin]: ({ accountName, companyNames }) =>
    `giao quyền quản trị tại ${companyNames.join(', ')} cho ${accountName}`,
  [EAdminCommandJob.AssignCeo]: ({ accountName, companyNames }) =>
    `gán vai trò Tổng giám đốc cho ${accountName} tại ${companyNames.join(', ')}`,
};

const composeAdminCommandMail = (notice: IAdminCommandNotice): TMailContent =>
  composeControlMail(
    { actor: `Đội phát triển, người chạy lệnh ${notice.runBy},`, at: notice.at },
    `${describeAdminCommand[notice.job](notice)} theo văn bản số ${notice.documentNo} ngày ${formatDay(notice.documentDate)}`,
  );

const composePasswordChangedMail = (notice: IPasswordChangedNotice): TMailContent => ({
  subject: 'Finny: mật khẩu đã đổi',
  text: `Mật khẩu Finny của bạn vừa được đổi lúc ${formatDateTime(new Date(notice.at))}. Nếu không phải bạn đổi, hãy báo ngay Tổng giám đốc`,
});

const composeEmailChangedMail = (notice: IEmailChangedNotice): TMailContent => ({
  subject: 'Finny: email đăng nhập đã đổi',
  text: `Quản trị viên vừa đổi email đăng nhập Finny của bạn từ ${notice.oldEmail} sang ${notice.newEmail} lúc ${formatDateTime(new Date(notice.at))}. Nếu bạn không yêu cầu việc này, hãy báo ngay Tổng giám đốc`,
});

const composeAccountLockedMail = (notice: IAccountLockedNotice): TMailContent => {
  // Bảng 3.3d: a resignation is recorded by HR, so HR is told when it is wrong (TASK-1551).
  const ending = notice.lastWorkingDay
    ? ` vì bạn nghỉ việc, ngày làm việc cuối cùng ${formatDay(notice.lastWorkingDay)}. Nếu không đúng, hãy báo ngay bộ phận Nhân sự`
    : '. Nếu bạn không biết lý do, hãy liên hệ quản trị viên';
  return {
    subject: 'Finny: tài khoản đã khóa',
    text: `Tài khoản Finny của bạn đã bị ${notice.isEmergency ? 'Tổng giám đốc khóa khẩn' : 'khóa'} lúc ${formatDateTime(new Date(notice.at))}${ending}`,
  };
};

const OFFICER_TITLES: Readonly<Record<TCompanyOfficer, string>> = {
  [ECompanyOfficer.ChiefAccountant]: 'kế toán trưởng',
  [ECompanyOfficer.LegalRepresentative]: 'người đại diện theo pháp luật',
};

/** Bảng 3.3a writes an empty officer as "trống". */
const describeOfficerChange = (companyName: string, change: TOfficerChange): string =>
  `đổi ${OFFICER_TITLES[change.kind]} của ${companyName} từ ${change.from ?? 'trống'} sang ${change.to ?? 'trống'}`;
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

/**
 * FIN-03 QT-32 c: "Thêm tài khoản Techcombank, số cuối 4999 cho NCC-04", a new default account in
 * the same words.
 */
const composePartnerBankAccountMail = (notice: IPartnerBankAccountControlNotice): TMailContent => {
  const { added, defaultAccount } = notice;
  const partner = `${notice.partner.code} (${notice.partner.name})`;
  const sentences = [
    ...(added === null
      ? []
      : [`Thêm tài khoản ${added.bank}, số cuối ${added.lastDigits} cho ${partner}. `]),
    ...(notice.isDefaultChanged
      ? [
          defaultAccount === null
            ? `${partner} không còn tài khoản mặc định. `
            : `Tài khoản mặc định của ${partner} đổi thành ${defaultAccount.bank}, số cuối ${defaultAccount.lastDigits}. `,
        ]
      : []),
  ];
  return {
    subject: 'Finny: thông báo kiểm soát, tài khoản ngân hàng của đối tác',
    text: `${sentences.join('')}Người thực hiện: ${notice.actorName}, lúc ${formatDateTime(new Date(notice.changedAt))}`,
  };
};

const CONTROL_LEVEL_WORDS: Record<EManualControlLevel, string> = {
  [EManualControlLevel.Free]: 'Tự do',
  [EManualControlLevel.Sensitive]: 'Nhạy cảm',
  [EManualControlLevel.Blocked]: 'Chặn',
};

/** FIN-02 Bảng 3.1 row 9, with the role of the actor (issue #6) and the children raised (#5). */
const composeControlLevelMail = (notice: IAccountControlLevelChangedNotice): TMailContent => {
  const { raisedCodes, otherCompanyCount } = notice;
  const total = raisedCodes.length + otherCompanyCount;
  const others = otherCompanyCount > 0 ? [`${otherCompanyCount} tài khoản của pháp nhân khác`] : [];
  const named = raisedCodes.length > 0 ? [raisedCodes.join(', ')] : [];
  const raised =
    total > 0
      ? `, kèm ${total} tài khoản con nâng theo: ${[...named, ...others].join(' và ')},`
      : '';
  return composeControlMail(
    { ...notice, actor: `${notice.actor} (${notice.actorRole})` },
    `đổi mức kiểm soát lập tay của tài khoản ${notice.isShared ? 'dùng chung ' : ''}` +
      `${notice.accountCode} từ ${CONTROL_LEVEL_WORDS[notice.before]} sang ` +
      `${CONTROL_LEVEL_WORDS[notice.after]}${raised}`,
  );
};

/** FIN-02 Bảng 3.1 row 26, word for word but the person, named instead of their title. */
const composeFsIssuedOnFilledMail = (notice: IFsIssuedOnFilledNotice): TMailContent => ({
  subject: CONTROL_SUBJECT,
  text:
    `${notice.actor} vừa điền ngày phát hành báo cáo tài chính năm ${notice.year} của ` +
    `${notice.companyName} lúc ${formatDateTime(new Date(notice.at))}. ` +
    'Từ nay bút toán đã ghi sổ của năm này không sửa, không hủy được. Mở Finny để xem',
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

const repeatedWrongPasswordsSchema = z.object({
  failures: z.number().int().positive(),
  addresses: z.number().int().positive(),
}) satisfies z.ZodType<IRepeatedWrongPasswordsNotice>;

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

const adminCommandSchema = z.object({
  job: z.enum(EAdminCommandJob),
  runBy: z.string(),
  accountName: z.string(),
  companyNames: z.array(z.string()).min(1),
  documentNo: z.string(),
  documentDate: z.iso.date(),
  at: isoMoment,
}) satisfies z.ZodType<IAdminCommandNotice>;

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
  lastWorkingDay: z.iso.date().optional(),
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

const dualRoleEvidenceSchema = companyNoticeSchema.extend({
  fileName: z.string(),
}) satisfies z.ZodType<IDualRoleEvidenceNotice>;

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

const departmentHeadWithoutRoleSchema = z.object({
  actor: z.string(),
  headName: z.string(),
  departmentName: z.string(),
  companyName: z.string(),
}) satisfies z.ZodType<IDepartmentHeadWithoutRoleNotice>;

const departmentHrFlagRemovedSchema = companyNoticeSchema.extend({
  departmentName: z.string(),
}) satisfies z.ZodType<IDepartmentHrFlagRemovedNotice>;

const departmentHrFlagSetSchema = departmentHrFlagRemovedSchema.extend({
  headName: z.string().nullable(),
}) satisfies z.ZodType<IDepartmentHrFlagSetNotice>;

/** The notices about a company or a department (FIN-01 UC 4.6, 4.7). */
const composeOrganisationMail = (kind: string, payload: unknown): TMailContent | null => {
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
    case ENotificationKind.DualRoleEvidenceUploadedControl: {
      const notice = dualRoleEvidenceSchema.parse(payload);
      return {
        subject: CONTROL_SUBJECT,
        text: `${notice.actor} vừa tải tệp căn cứ Được kiêm nhiệm ${notice.fileName} cho ${notice.companyName} lúc ${formatDateTime(new Date(notice.at))}. Hãy xem lại nếu tệp không do Tổng giám đốc ký`,
      };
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
    case ENotificationKind.DepartmentHeadWithoutRole: {
      const notice = departmentHeadWithoutRoleSchema.parse(payload);
      return {
        subject: TASK_SUBJECT,
        text: `${notice.actor} vừa đặt ${notice.headName} làm trưởng phòng ${notice.departmentName} tại ${notice.companyName}. Người này chưa giữ vai trò Quản lý. Hãy gán vai trò Quản lý nếu cần`,
      };
    }
    case ENotificationKind.DepartmentHrFlagSetControl: {
      const notice = departmentHrFlagSetSchema.parse(payload);
      const head =
        notice.headName === null
          ? 'phòng chưa có trưởng phòng'
          : `trưởng phòng hiện tại là ${notice.headName}`;
      return composeControlMail(
        notice,
        `đặt dấu Bộ phận Nhân sự cho phòng ban ${notice.departmentName} tại ${notice.companyName}, ${head},`,
      );
    }
    case ENotificationKind.DepartmentHrFlagRemovedControl: {
      const notice = departmentHrFlagRemovedSchema.parse(payload);
      return composeControlMail(
        notice,
        `bỏ dấu Bộ phận Nhân sự của phòng ban ${notice.departmentName} tại ${notice.companyName}`,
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
    case ENotificationKind.AdminCommandControl:
      return composeAdminCommandMail(adminCommandSchema.parse(payload));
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
  amend_posted: 'Sửa, hủy bút toán đã ghi sổ',
  // Mails waiting to be sent again may still name it.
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
    case ENotificationKind.RepeatedWrongPasswords:
      return composeRepeatedWrongPasswordsMail(repeatedWrongPasswordsSchema.parse(payload));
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

const bankAccountRefSchema = z.object({ bank: z.string(), lastDigits: z.string() });

const partnerBankAccountNoticeSchema = z.object({
  actorName: z.string(),
  changedAt: z.iso.datetime(),
  partner: z.object({ code: z.string(), name: z.string() }),
  added: bankAccountRefSchema.nullable(),
  isDefaultChanged: z.boolean(),
  defaultAccount: bankAccountRefSchema.nullable(),
}) satisfies z.ZodType<IPartnerBankAccountControlNotice>;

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

const controlLevelNoticeSchema = z.object({
  actor: z.string(),
  actorRole: z.string(),
  at: isoMoment,
  accountCode: z.string(),
  isShared: z.boolean(),
  before: z.enum(EManualControlLevel),
  after: z.enum(EManualControlLevel),
  raisedCodes: z.array(z.string()),
  otherCompanyCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IAccountControlLevelChangedNotice>;

const fsIssuedOnFilledNoticeSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  year: z.number().int(),
  companyName: z.string(),
}) satisfies z.ZodType<IFsIssuedOnFilledNotice>;

/** The FIN-02 notices: catalogues of accounting. */
const composeCatalogueMail = (kind: string, payload: unknown): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.AccountControlLevelChanged:
      return composeControlLevelMail(controlLevelNoticeSchema.parse(payload));
    case ENotificationKind.FsIssuedOnFilledControl:
      return composeFsIssuedOnFilledMail(fsIssuedOnFilledNoticeSchema.parse(payload));
    default:
      return null;
  }
};

/** The FIN-03 notices: code change requests, merges, and the reminders to do the same in MISA. */
const composePartnerMail = (kind: string, payload: unknown): TMailContent | null => {
  switch (kind) {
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
    case ENotificationKind.PartnerBankAccountControl:
      return composePartnerBankAccountMail(partnerBankAccountNoticeSchema.parse(payload));
    case ENotificationKind.PartnerMergeMisaReminder:
      return composeMergeMisaReminderMail(mergeMisaReminderNoticeSchema.parse(payload));
    case ENotificationKind.PartnerCodeChangeMisaReminder:
      return composeCodeChangeMisaReminderMail(codeChangeMisaReminderNoticeSchema.parse(payload));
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
    composeOrganisationMail(kind, payload) ??
    composePartnerMail(kind, payload) ??
    composeCatalogueMail(kind, payload) ??
    composeEmployeeMail(kind, payload, formatDateTime, composeControlMail) ??
    composeCashMail(kind, payload, formatDateTime) ??
    composeLedgerMail(kind, payload, { formatDateTime, controlSubject: CONTROL_SUBJECT }) ??
    composePolicyMail(kind, payload, formatDateTime) ??
    composePeriodMail(kind, payload, formatDateTime);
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
  kind === ENotificationKind.EmailChanged
    ? emailChangedSchema.parse(payload).sendTo
    : findEmployeeMailAddress(kind, payload);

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
