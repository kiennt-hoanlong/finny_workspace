import { EPeriodLockConditionCode } from '@finny/shared';
import { z } from 'zod';
import { IMailMessage } from '../../mail/mail-transport';
import { formatDay } from './employee-notice-templates';
import {
  ENotificationKind,
  IFsIssueOverdueNotice,
  IPeriodActionNotice,
  IPeriodLedgerMismatchNotice,
  TPeriodLedgerChange,
  IPeriodLockedNotice,
  IPeriodLockOverdueNotice,
  IPeriodRelockReminderNotice,
  IPeriodReopenExpiredNotice,
} from './notification-kinds';

type TMailContent = Pick<IMailMessage, 'subject' | 'text'>;

const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const TASK_SUBJECT = 'Finny: việc cần xử lý';
const APPROVAL_SUBJECT = 'Finny: yêu cầu xác nhận';
const INFO_SUBJECT = 'Finny: thông tin';
const REVIEW = 'Hãy xem lại nếu việc này không theo chỉ đạo';
const SEE_REASON = 'Mở Finny để xem lý do.';

/** Bảng 3.1 dòng 5: how the reminder names a condition of QT-66 not met. */
const UNMET_LABELS: Partial<Record<EPeriodLockConditionCode, string>> = {
  [EPeriodLockConditionCode.PreviousPeriodsLocked]: 'còn kỳ trước chưa khóa',
  [EPeriodLockConditionCode.NoDraftEntries]: 'còn bút toán nháp',
  [EPeriodLockConditionCode.ChiefAccountantNamed]: 'pháp nhân chưa khai báo kế toán trưởng',
  [EPeriodLockConditionCode.NoOpenIncident]: 'còn sự cố sửa dữ liệu chưa giải quyết',
};

/** `2027-01` as the notices write it: `01/2027`. */
const formatPeriod = (period: string): string => `${period.slice(5, 7)}/${period.slice(0, 4)}`;

const isoMoment = z.iso.datetime();
const month = z.string().regex(/^\d{4}-\d{2}$/);
const day = z.iso.date();

const actionSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  period: month,
  companyName: z.string(),
}) satisfies z.ZodType<IPeriodActionNotice>;

const mismatchSchema = actionSchema.extend({
  link: z.string().nullable(),
}) satisfies z.ZodType<IPeriodLedgerMismatchNotice>;

const changeSchema = z.object({
  previousLockedAt: isoMoment,
  added: z.array(z.string()),
  amended: z.array(z.string()),
  cancelled: z.array(z.string()),
}) satisfies z.ZodType<TPeriodLedgerChange>;

const lockedSchema = actionSchema.extend({
  ledgerHash: z.string(),
  change: changeSchema.nullable(),
}) satisfies z.ZodType<IPeriodLockedNotice>;

const overdueSchema = z.object({
  period: month,
  companyName: z.string(),
  overdueDays: z.number().int(),
  deadline: day,
  unmet: z.array(z.enum(EPeriodLockConditionCode)),
}) satisfies z.ZodType<IPeriodLockOverdueNotice>;

const fsOverdueSchema = z.object({
  year: z.number().int(),
  companyName: z.string(),
  yearEndDate: day,
  days: z.number().int(),
}) satisfies z.ZodType<IFsIssueOverdueNotice>;

const expiredSchema = z.object({
  at: isoMoment,
  period: month,
  nextPeriod: month,
  companyName: z.string(),
}) satisfies z.ZodType<IPeriodReopenExpiredNotice>;

const relockSchema = z.object({
  actor: z.string(),
  period: month,
  companyName: z.string(),
  deadline: day,
}) satisfies z.ZodType<IPeriodRelockReminderNotice>;

/** "thêm 1 bút toán BT-2027-00046; sửa 2 bút toán …": the kinds of change that happened. */
const describeChange = (change: TPeriodLedgerChange): string =>
  (
    [
      ['thêm', change.added],
      ['sửa', change.amended],
      ['hủy', change.cancelled],
    ] as const
  )
    .filter(([, numbers]) => numbers.length > 0)
    .map(([verb, numbers]) => `${verb} ${numbers.length} bút toán ${numbers.join(', ')}`)
    .join('; ');

const composeLocked = (
  notice: IPeriodLockedNotice,
  formatDateTime: (moment: Date) => string,
): TMailContent => {
  const where = `Kỳ ${formatPeriod(notice.period)} của ${notice.companyName}`;
  const when = formatDateTime(new Date(notice.at));
  if (notice.change === null) {
    return {
      subject: CONTROL_SUBJECT,
      text: `${where} vừa được ${notice.actor} khóa lúc ${when}. Mã kiểm tra sổ: ${notice.ledgerHash}`,
    };
  }
  const listed = describeChange(notice.change);
  const since = formatDateTime(new Date(notice.change.previousLockedAt));
  return {
    subject: CONTROL_SUBJECT,
    text: `${where} vừa được ${notice.actor} khóa lại lúc ${when}. Sổ đã thay đổi so với lần khóa lúc ${since}${listed ? `: ${listed}` : ''}. Mã kiểm tra sổ mới: ${notice.ledgerHash}`,
  };
};

const composeOverdue = (notice: IPeriodLockOverdueNotice): TMailContent => {
  const unmet = notice.unmet.flatMap((code) => UNMET_LABELS[code] ?? []);
  const conditions = unmet.length > 0 ? ` Điều kiện khóa chưa đạt: ${unmet.join('; ')}.` : '';
  return {
    subject: CONTROL_SUBJECT,
    text: `Kỳ ${formatPeriod(notice.period)} của ${notice.companyName} đã quá hạn khóa kỳ ${notice.overdueDays} ngày, hạn là ${formatDay(notice.deadline)}.${conditions} Hãy nhắc Kế toán trưởng khóa kỳ`,
  };
};

const composeExpired = (
  notice: IPeriodReopenExpiredNotice,
  formatDateTime: (moment: Date) => string,
  isDecider: boolean,
): TMailContent => {
  const request = `Đề nghị mở lại kỳ ${formatPeriod(notice.period)} của ${notice.companyName}`;
  const why = `hết hiệu lực vì kỳ ${formatPeriod(notice.nextPeriod)} vừa được khóa lúc ${formatDateTime(new Date(notice.at))}`;
  return isDecider
    ? {
        subject: INFO_SUBJECT,
        text: `${request} đang chờ bạn xác nhận đã ${why}. Bạn không cần làm gì thêm`,
      }
    : {
        subject: APPROVAL_SUBJECT,
        text: `${request} đã ${why}. Kỳ ${formatPeriod(notice.period)} vẫn Đã khóa`,
      };
};

/**
 * FIN-02 Bảng 3.1 dòng 1 to 6, 18, 19, 23, 27; dòng 4 as "Chưa có FIN-21" of issue #37. A reason typed by a user is never quoted (QT-84 d);
 * entry numbers and the ledger hash are made by the system and go in as they are.
 */
export const composePeriodMail = (
  kind: string,
  payload: unknown,
  formatDateTime: (moment: Date) => string,
): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.PeriodLockedControl:
      return composeLocked(lockedSchema.parse(payload), formatDateTime);
    case ENotificationKind.PeriodReopenedControl: {
      const notice = actionSchema.parse(payload);
      return {
        subject: CONTROL_SUBJECT,
        text: `${notice.actor} vừa mở lại kỳ ${formatPeriod(notice.period)} của ${notice.companyName} lúc ${formatDateTime(new Date(notice.at))}. ${SEE_REASON} ${REVIEW}`,
      };
    }
    case ENotificationKind.PeriodLedgerMismatchControl: {
      const notice = mismatchSchema.parse(payload);
      const text = `${notice.actor} vừa bấm Kiểm tra sổ kỳ ${formatPeriod(notice.period)} của ${notice.companyName} lúc ${formatDateTime(new Date(notice.at))} và thấy sổ kế toán đã bị sửa ngoài Finny sau khi khóa kỳ. Hãy yêu cầu Kế toán trưởng kiểm tra lại sổ kỳ này`;
      return {
        subject: CONTROL_SUBJECT,
        text: notice.link === null ? text : `${text}: ${notice.link}`,
      };
    }
    case ENotificationKind.PeriodLockOverdueControl:
      return composeOverdue(overdueSchema.parse(payload));
    case ENotificationKind.FsIssueOverdueControl: {
      const notice = fsOverdueSchema.parse(payload);
      return {
        subject: CONTROL_SUBJECT,
        text: `Năm ${notice.year} của ${notice.companyName} kết thúc ${formatDay(notice.yearEndDate)}, đã quá ${notice.days} ngày mà chưa điền ngày phát hành báo cáo tài chính năm. Hãy nhắc Kế toán trưởng điền ngày phát hành sau khi nộp báo cáo`,
      };
    }
    case ENotificationKind.PeriodReopenExpired:
      return composeExpired(expiredSchema.parse(payload), formatDateTime, false);
    case ENotificationKind.PeriodReopenExpiredDecider:
      return composeExpired(expiredSchema.parse(payload), formatDateTime, true);
    case ENotificationKind.PeriodRelockReminder: {
      const notice = relockSchema.parse(payload);
      return {
        subject: TASK_SUBJECT,
        text: `Kỳ ${formatPeriod(notice.period)} của ${notice.companyName} vừa được ${notice.actor} mở lại. ${SEE_REASON} Hãy sửa và khóa lại trước ${formatDay(notice.deadline)}`,
      };
    }
    case ENotificationKind.PeriodReopenConfirmedControl: {
      const notice = actionSchema.parse(payload);
      return {
        subject: CONTROL_SUBJECT,
        text: `${notice.actor} vừa xác nhận đề nghị mở lại kỳ ${formatPeriod(notice.period)} của ${notice.companyName} lúc ${formatDateTime(new Date(notice.at))}. ${SEE_REASON} ${REVIEW}`,
      };
    }
    default:
      return null;
  }
};
