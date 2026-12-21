import { ELedgerCheckType } from '@finny/shared';
import { z } from 'zod';
import { IMailMessage } from '../../mail/mail-transport';
import {
  ELedgerCheckWork,
  ENotificationKind,
  IBalanceRecalculatedNotice,
  IDiscrepancyResolvedNotice,
  IJournalReversedNotice,
  ILedgerTamperAdminNotice,
  ILedgerTamperNotice,
  IReconciliationDiscrepancyNotice,
  IReconciliationRunFailedNotice,
  TLedgerCheckWork,
} from './notification-kinds';

type TMailContent = Pick<IMailMessage, 'subject' | 'text'>;

/** What the ledger mails share with every other mail. */
interface ILedgerMailContext {
  formatDateTime: (moment: Date) => string;
  controlSubject: string;
}

const isoMoment = z.iso.datetime();
const month = z.string().regex(/^\d{4}-\d{2}$/);

const reversedSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  companyName: z.string(),
  originalNumber: z.string(),
  reversalNumber: z.string(),
  month,
  author: z.string(),
  poster: z.string(),
}) satisfies z.ZodType<IJournalReversedNotice>;

const discrepancySchema = z.object({
  companyName: z.string(),
  startedAt: isoMoment,
  discrepancyCount: z.number().int().positive(),
  months: z.array(month).min(1),
}) satisfies z.ZodType<IReconciliationDiscrepancyNotice>;

const discrepancyResolvedSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  companyName: z.string(),
  startedAt: isoMoment,
  months: z.array(month).min(1),
}) satisfies z.ZodType<IDiscrepancyResolvedNotice>;

const recalculatedSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  companyName: z.string(),
  remainingCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IBalanceRecalculatedNotice>;

const tamperFactsSchema = z.object({
  companyName: z.string(),
  checkType: z.enum(ELedgerCheckType),
  months: z.array(month).min(1),
  detectedAt: isoMoment,
});

const tamperSchema = tamperFactsSchema.extend({
  entryNumbers: z.array(z.string()),
  moreCount: z.number().int().nonnegative(),
  actor: z.string().optional(),
}) satisfies z.ZodType<ILedgerTamperNotice>;

const tamperAdminSchema = tamperFactsSchema.extend({
  lastMatchedAt: isoMoment.nullable(),
}) satisfies z.ZodType<ILedgerTamperAdminNotice>;

const runFailedSchema = z.object({
  companyName: z.string(),
  startedAt: isoMoment,
  work: z.enum(ELedgerCheckWork),
}) satisfies z.ZodType<IReconciliationRunFailedNotice>;

/** `01/2027` for `2027-01`. */
const formatMonth = (value: string): string => `${value.slice(5, 7)}/${value.slice(0, 4)}`;

const listMonths = (months: readonly string[]): string => months.map(formatMonth).join(', ');

const CHECK_NAMES: Readonly<Record<ELedgerCheckType, string>> = {
  [ELedgerCheckType.EntryChecksum]: 'lệch mã kiểm tra bút toán',
  [ELedgerCheckType.PeriodChecksum]: 'lệch mã kiểm tra sổ',
  [ELedgerCheckType.NumberGap]: 'nhảy số bút toán',
};

const listNumbers = ({ entryNumbers, moreCount }: ILedgerTamperNotice): string =>
  entryNumbers.join(', ') + (moreCount > 0 ? ` và ${moreCount} số khác` : '');

const describeTampering = (notice: ILedgerTamperNotice): string => {
  const books = `sổ của ${notice.companyName} kỳ ${listMonths(notice.months)}`;
  switch (notice.checkType) {
    case ELedgerCheckType.EntryChecksum:
      return `${books} bị sửa ngoài Finny: bút toán ${listNumbers(notice)} có mã kiểm tra khác mã đã lưu`;
    case ELedgerCheckType.PeriodChecksum:
      return `${books} bị sửa ngoài Finny: mã kiểm tra sổ của kỳ khác mã đã lưu lúc khóa kỳ`;
    case ELedgerCheckType.NumberGap:
      return `${books} thiếu số bút toán ${listNumbers(notice)}`;
  }
};

/** What "Kiểm tra sổ" found: the words of FIN-02 Bảng 3.1 row 4 when it is the code of the period. */
const describeCheckedPeriod = (notice: ILedgerTamperNotice): string =>
  notice.checkType === ELedgerCheckType.EntryChecksum
    ? `bút toán ${listNumbers(notice)} có mã kiểm tra khác mã đã lưu, sổ đã bị sửa ngoài Finny`
    : 'mã kiểm tra sổ không khớp, sổ đã bị thay đổi sau khi khóa kỳ';

const FAILED_WORK: Readonly<
  Record<TLedgerCheckWork, { subject: string; name: string; after: string }>
> = {
  [ELedgerCheckWork.Reconciliation]: {
    subject: 'Finny: đối soát số dư bị lỗi',
    name: 'Lượt đối soát số dư',
    after: 'Đêm sau hệ thống chạy lượt mới. Mở Finny để xem lượt bị lỗi',
  },
  [ELedgerCheckWork.IntegrityCheck]: {
    subject: 'Finny: so mã kiểm tra sổ bị lỗi',
    name: 'Lần so mã kiểm tra sổ',
    after: 'Đêm sau hệ thống chạy lần mới',
  },
  [ELedgerCheckWork.Recalculation]: {
    subject: 'Finny: tính lại số dư bị lỗi',
    name: 'Lượt tính lại số dư từ sổ',
    after: 'Số dư đang lưu không đổi. Mở Finny để xem lượt bị lỗi',
  },
};

/** The FIN-13 notices, worded as Bảng 3.1 rows 3, 10 to 13 and 15 to 18. */
export const composeLedgerMail = (
  kind: string,
  payload: unknown,
  { formatDateTime, controlSubject }: ILedgerMailContext,
): TMailContent | null => {
  const at = (moment: string): string => formatDateTime(new Date(moment));
  switch (kind) {
    case ENotificationKind.JournalReversedControl: {
      const notice = reversedSchema.parse(payload);
      return {
        subject: controlSubject,
        text: `${notice.actor} vừa đảo bút toán ${notice.originalNumber} của ${notice.companyName} bằng bút toán ${notice.reversalNumber}, kỳ ${formatMonth(notice.month)}, lúc ${at(notice.at)}. Người lập: ${notice.author}. Người ghi sổ: ${notice.poster}. Mở Finny để xem lý do`,
      };
    }
    case ENotificationKind.ReconciliationDiscrepancyControl: {
      const notice = discrepancySchema.parse(payload);
      return {
        subject: controlSubject,
        text: `Lượt đối soát số dư của ${notice.companyName} lúc ${at(notice.startedAt)} có ${notice.discrepancyCount} dòng lệch ở kỳ ${listMonths(notice.months)}. Kế toán trưởng đã được báo để xử lý. Mở Finny để xem các dòng lệch`,
      };
    }
    case ENotificationKind.ReconciliationDiscrepancy: {
      const notice = discrepancySchema.parse(payload);
      return {
        subject: 'Finny: đối soát số dư có dòng lệch',
        text: `Đối soát số dư của ${notice.companyName} lúc ${at(notice.startedAt)} có ${notice.discrepancyCount} dòng lệch ở kỳ ${listMonths(notice.months)}. Hãy mở lượt đối soát để tìm nguyên nhân và xử lý`,
      };
    }
    case ENotificationKind.DiscrepancyResolvedControl: {
      const notice = discrepancyResolvedSchema.parse(payload);
      return {
        subject: controlSubject,
        text: `${notice.actor} vừa đánh dấu đã xử lý 1 dòng chênh lệch của lượt đối soát lúc ${at(notice.startedAt)} của ${notice.companyName}, kỳ ${listMonths(notice.months)}, lúc ${at(notice.at)}. Mở Finny để xem lý do`,
      };
    }
    case ENotificationKind.BalanceRecalculatedControl: {
      const notice = recalculatedSchema.parse(payload);
      return {
        subject: controlSubject,
        text: `${notice.actor} vừa tính lại số dư từ sổ của ${notice.companyName} cho mọi kỳ, kể cả kỳ đã khóa, lúc ${at(notice.at)}. Còn ${notice.remainingCount} dòng lệch. Mở Finny để xem lý do`,
      };
    }
    case ENotificationKind.LedgerTamperControl: {
      const notice = tamperSchema.parse(payload);
      if (notice.actor !== undefined) {
        return {
          subject: controlSubject,
          text: `${notice.actor} vừa bấm Kiểm tra sổ kỳ ${listMonths(notice.months)} của ${notice.companyName} lúc ${at(notice.detectedAt)}: ${describeCheckedPeriod(notice)}. Hệ thống đã mở sự cố sửa dữ liệu. Hãy mở sự cố để theo dõi`,
        };
      }
      return {
        subject: controlSubject,
        text: `Kiểm tra hằng đêm lúc ${at(notice.detectedAt)} thấy ${describeTampering(notice)}. Hệ thống đã mở sự cố sửa dữ liệu. ${notice.companyName} chưa khóa kỳ và chưa tính lại số dư từ sổ được cho tới khi sự cố được giải quyết`,
      };
    }
    case ENotificationKind.LedgerTamperAdmin: {
      const notice = tamperAdminSchema.parse(payload);
      const lastMatched =
        notice.lastMatchedAt === null
          ? 'Chưa có lần kiểm khớp nào trước đó'
          : `Lần kiểm khớp gần nhất ${at(notice.lastMatchedAt)}`;
      return {
        subject: 'Finny: sổ có dấu hiệu bị sửa ngoài Finny',
        text: `Sổ của ${notice.companyName} kỳ ${listMonths(notice.months)} có dấu hiệu bị sửa ngoài Finny (loại: ${CHECK_NAMES[notice.checkType]}). ${lastMatched}, phát hiện ${at(notice.detectedAt)}. Hãy kiểm tra truy cập cơ sở dữ liệu trong khoảng này`,
      };
    }
    case ENotificationKind.ReconciliationRunFailed: {
      const notice = runFailedSchema.parse(payload);
      const { subject, name, after } = FAILED_WORK[notice.work];
      return {
        subject,
        text: `${name} lúc ${at(notice.startedAt)} của ${notice.companyName} bị lỗi, chưa chạy xong. ${after}`,
      };
    }
    default:
      return null;
  }
};
