import { z } from 'zod';
import { formatDay } from '../../common/rules/calendar';
import { IMailMessage } from '../../mail/mail-transport';
import { TASK_SUBJECT } from './cash-notice-templates';
import {
  ENotificationKind,
  ICompanyLostLastHolderNotice,
  IJobFailedNotice,
  ILeaverAdvanceNotice,
  IMonthlyReportNotice,
  IPayrollAccountChangedNotice,
  IPayrollAccountDuplicateNotice,
  IResignationControlNotice,
  IResignationMistakenNotice,
  IResignationRecordedNotice,
} from './notification-kinds';

type TMailContent = Pick<IMailMessage, 'subject' | 'text'>;

const isoMoment = z.iso.datetime();
const calendarDay = z.iso.date();

/** The day after a calendar day, `21/01/2027` for `2027-01-20`. */
const formatNextDay = (day: string): string => {
  const next = new Date(Date.parse(`${day}T00:00:00Z`) + 24 * 60 * 60 * 1000);
  return formatDay(next.toISOString().slice(0, 10));
};

const payrollAccountChangedSchema = z.object({
  change: z.enum(['SET', 'CHANGED', 'REMOVED']),
  employeeCode: z.string(),
  companyName: z.string(),
  bankName: z.string().nullable(),
  accountNo: z.string().nullable(),
  holder: z.string().nullable(),
  at: isoMoment,
  sendTo: z.string(),
}) satisfies z.ZodType<IPayrollAccountChangedNotice>;

const resignationRecordedSchema = z.object({
  isCancelled: z.boolean(),
  employeeCode: z.string(),
  companyName: z.string(),
  lastDay: calendarDay,
  at: isoMoment,
}) satisfies z.ZodType<IResignationRecordedNotice>;

const resignationControlSchema = z.object({
  actor: z.string(),
  employeeCode: z.string(),
  employeeName: z.string(),
  companyName: z.string(),
  lastDay: calendarDay,
  at: isoMoment,
}) satisfies z.ZodType<IResignationControlNotice>;

const leaverAdvanceSchema = z.object({
  employeeCode: z.string(),
  employeeName: z.string(),
  lastDay: calendarDay,
}) satisfies z.ZodType<ILeaverAdvanceNotice>;

const resignationMistakenSchema = z.object({
  employeeName: z.string(),
  lastDay: calendarDay,
}) satisfies z.ZodType<IResignationMistakenNotice>;

const payrollDuplicateSchema = z.object({
  actor: z.string(),
  accountNo: z.string(),
  employeeCode: z.string(),
  employeeName: z.string(),
  companyName: z.string(),
  otherCode: z.string(),
  at: isoMoment,
}) satisfies z.ZodType<IPayrollAccountDuplicateNotice>;

const lostLastHolderSchema = z.object({
  personName: z.string(),
  lost: z.enum(['ADMINISTRATOR', 'CEO']),
  companyNames: z.array(z.string()),
}) satisfies z.ZodType<ICompanyLostLastHolderNotice>;

const jobFailedSchema = z.object({
  jobName: z.string(),
  at: isoMoment,
}) satisfies z.ZodType<IJobFailedNotice>;

const monthlyReportSchema = z.object({
  companyName: z.string(),
  month: z.string(),
  lines: z.array(z.string()),
}) satisfies z.ZodType<IMonthlyReportNotice>;

const LOST_HOLDERS: Readonly<Record<ICompanyLostLastHolderNotice['lost'], string>> = {
  ADMINISTRATOR: 'quản trị viên',
  CEO: 'Tổng giám đốc',
};

/** Bảng 3.3d: the owner asks for the account back on "Hồ sơ của tôi", and tells the director. */
const ASK_AGAIN =
  'Nếu thông tin này không đúng, hãy mở Hồ sơ của tôi để gửi đề nghị đổi lại, và báo ngay Tổng giám đốc';

const composePayrollAccountMail = (
  notice: IPayrollAccountChangedNotice,
  formatDateTime: (moment: Date) => string,
): TMailContent => {
  const at = formatDateTime(new Date(notice.at));
  const subject = `hồ sơ ${notice.employeeCode} tại ${notice.companyName}`;
  if (notice.change === 'REMOVED') {
    return {
      subject: 'Finny: tài khoản nhận lương',
      text: `Tài khoản nhận lương của ${subject} vừa được bỏ lúc ${at}. ${ASK_AGAIN}`,
    };
  }
  const verb = notice.change === 'SET' ? 'đặt là' : 'đổi thành';
  return {
    subject: 'Finny: tài khoản nhận lương',
    text: `Tài khoản nhận lương của ${subject} vừa được ${verb} ${notice.bankName ?? ''}, số ${notice.accountNo ?? ''}, chủ tài khoản ${notice.holder ?? ''}, lúc ${at}. ${ASK_AGAIN}`,
  };
};

const composeResignationMail = (
  notice: IResignationRecordedNotice,
  formatDateTime: (moment: Date) => string,
): TMailContent => ({
  subject: 'Finny: hồ sơ nhân viên của bạn',
  text: notice.isCancelled
    ? `Ngày nghỉ việc trên hồ sơ ${notice.employeeCode} tại ${notice.companyName} vừa được hủy lúc ${formatDateTime(new Date(notice.at))}`
    : `Hồ sơ nhân viên ${notice.employeeCode} tại ${notice.companyName} vừa được ghi nghỉ việc, ngày làm việc cuối cùng ${formatDay(notice.lastDay)}. Tài khoản sẽ bị khóa lúc 00:00 ${formatNextDay(notice.lastDay)} nếu bạn không còn làm ở pháp nhân nào khác. Nếu không đúng, hãy báo ngay bộ phận Nhân sự`,
});

/**
 * The notices of employee records (FIN-01 UC 4.8, Bảng 3.3a and 3.3d, word for word). `null` for a
 * kind that is not one of them. `controlMail` builds the shared shape of a control notice.
 */
export const composeEmployeeMail = (
  kind: string,
  payload: unknown,
  formatDateTime: (moment: Date) => string,
  controlMail: (notice: { actor: string; at: string }, what: string) => TMailContent,
): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.PayrollAccountChanged:
      return composePayrollAccountMail(payrollAccountChangedSchema.parse(payload), formatDateTime);
    case ENotificationKind.ResignationRecorded:
      return composeResignationMail(resignationRecordedSchema.parse(payload), formatDateTime);
    case ENotificationKind.ResignationControl: {
      const notice = resignationControlSchema.parse(payload);
      return controlMail(
        notice,
        `ghi nghỉ việc cho ${notice.employeeCode} ${notice.employeeName} tại ${notice.companyName}, ngày làm việc cuối cùng ${formatDay(notice.lastDay)},`,
      );
    }
    case ENotificationKind.LeaverAdvance: {
      const notice = leaverAdvanceSchema.parse(payload);
      return {
        subject: TASK_SUBJECT,
        text: `${notice.employeeCode} ${notice.employeeName} nghỉ việc, ngày làm việc cuối cùng ${formatDay(notice.lastDay)}, còn khoản tạm ứng chưa hoàn. Hãy thu hồi trước khi trả lương cuối. Hãy xem số dư tạm ứng ở sổ chi tiết theo đối tượng`,
      };
    }
    case ENotificationKind.ResignationMistaken: {
      const notice = resignationMistakenSchema.parse(payload);
      return {
        subject: TASK_SUBJECT,
        text: `Ngày nghỉ việc ${formatDay(notice.lastDay)} của ${notice.employeeName} bị ghi nhầm và đã được bỏ. Hãy mở khóa tài khoản và gán lại vai trò nếu đã gỡ`,
      };
    }
    case ENotificationKind.PayrollAccountDuplicateControl: {
      const notice = payrollDuplicateSchema.parse(payload);
      return controlMail(
        notice,
        `xác nhận tài khoản nhận lương số ${notice.accountNo} cho ${notice.employeeCode} ${notice.employeeName} tại ${notice.companyName}, số này đang là tài khoản nhận lương của ${notice.otherCode},`,
      );
    }
    case ENotificationKind.CompanyLostLastHolderControl: {
      const notice = lostLastHolderSchema.parse(payload);
      return {
        subject: 'Finny: thông báo kiểm soát',
        text: `${notice.personName} đã nghỉ việc nên ${notice.companyNames.join(', ')} không còn ${LOST_HOLDERS[notice.lost]} đang hoạt động. Hãy ký văn bản để đội phát triển giao quyền cho người thay`,
      };
    }
    case ENotificationKind.JobFailed: {
      const notice = jobFailedSchema.parse(payload);
      return {
        subject: 'Finny: việc chạy nền bị hỏng',
        text: `Việc ${notice.jobName} bị hỏng lúc ${formatDateTime(new Date(notice.at))}. Hãy báo đội phát triển kiểm tra và chạy lại`,
      };
    }
    case ENotificationKind.MonthlyReport: {
      const notice = monthlyReportSchema.parse(payload);
      const [year, month] = notice.month.split('-');
      return {
        subject: `Finny: báo cáo ngoại lệ tháng ${month}/${year} của ${notice.companyName}`,
        text: notice.lines.join('\n'),
      };
    }
    default:
      return null;
  }
};

/** A payroll account notice names the address it goes to: every one used in 90 days (QT-44.8 b). */
export const findEmployeeMailAddress = (kind: string, payload: unknown): string | null =>
  kind === ENotificationKind.PayrollAccountChanged
    ? payrollAccountChangedSchema.parse(payload).sendTo
    : null;
