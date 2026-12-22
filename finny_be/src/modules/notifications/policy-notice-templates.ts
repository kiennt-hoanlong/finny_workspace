import {
  EAccountingPolicyKey,
  EControlSettingKey,
  findControlSettingDefinition,
} from '@finny/shared';
import { z } from 'zod';
import { IMailMessage } from '../../mail/mail-transport';
import {
  ENotificationKind,
  IAccountPostingUnlockedNotice,
  IControlSettingChangedNotice,
  IPolicyChangedNotice,
  IVoucherRetentionChangedNotice,
} from './notification-kinds';

type TMailContent = Pick<IMailMessage, 'subject' | 'text'>;

const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const REVIEW = 'Hãy xem lại nếu việc này không theo chỉ đạo';

/** Bảng 4.7b, as notices name each choice. */
export const POLICY_LABELS: Readonly<Record<EAccountingPolicyKey, string>> = {
  [EAccountingPolicyKey.ActualExchangeRate]: 'Tỷ giá giao dịch thực tế',
  [EAccountingPolicyKey.SettlementRate]: 'Tỷ giá ghi sổ khi thu nợ, trả nợ',
  [EAccountingPolicyKey.CashCreditRate]: 'Tỷ giá ghi sổ bên Có tài khoản tiền',
  [EAccountingPolicyKey.GoodsWithoutInvoice]: 'Hàng về chưa có hóa đơn',
  [EAccountingPolicyKey.FixedAssetThreshold]: 'Ngưỡng ghi nhận tài sản cố định',
  [EAccountingPolicyKey.ToolAllocationMaxMonths]: 'Số tháng phân bổ công cụ dụng cụ tối đa',
  [EAccountingPolicyKey.ToolExpenseAtOnce]: 'Công cụ dụng cụ ghi một lần',
  [EAccountingPolicyKey.PrepaidAllocationMethod]: 'Cách phân bổ chi phí chờ phân bổ (242)',
  [EAccountingPolicyKey.ToolSaleUnallocated]: 'Bán công cụ dụng cụ chưa phân bổ hết',
  [EAccountingPolicyKey.ServiceCostFlow]: 'Luồng chi phí dịch vụ',
  [EAccountingPolicyKey.CashFlowMethod]: 'Phương pháp lập báo cáo lưu chuyển tiền tệ',
};

/** Bảng 4.7d, 4.7e, as notices and requests to the CEO name each setting. */
export const CONTROL_SETTING_LABELS: Readonly<Record<EControlSettingKey, string>> = {
  [EControlSettingKey.PeriodLockDeadlineDay]: 'Hạn khóa kỳ',
  [EControlSettingKey.FsIssueDeadlineDays]: 'Hạn điền ngày phát hành báo cáo tài chính năm',
  [EControlSettingKey.CeoConfirmsThresholdChange]: 'Tổng giám đốc xác nhận khi đổi ngưỡng',
  [EControlSettingKey.ReminderIntervalDays]: 'Số ngày nhắc lại',
};

/** A value as the notices of Bảng 3.1 write it: "ngày 20", "90 ngày", "Bật". */
const describeValue = (key: EControlSettingKey, value: number): string => {
  if (findControlSettingDefinition(key).isSwitch) {
    return value === 1 ? 'Bật' : 'Tắt';
  }
  return key === EControlSettingKey.PeriodLockDeadlineDay ? `ngày ${value}` : `${value} ngày`;
};

/** "từ ngày 20 sang ngày 15". */
export const describeControlChange = (
  key: EControlSettingKey,
  before: number,
  after: number,
): string => `từ ${describeValue(key, before)} sang ${describeValue(key, after)}`;

/**
 * Issue #30 (phương án A, until BA answers): a regulation number goes in a notice when it is a
 * plain code of letters, digits, "-", "/", "." up to 50 characters; typed text never does.
 */
const REGULATION_NO_PATTERN = /^[\p{L}\d./-]{1,50}$/u;

export const quoteRegulationNo = (documentNo: string): string | null =>
  REGULATION_NO_PATTERN.test(documentNo) ? documentNo : null;

const isoMoment = z.iso.datetime();

const unlockedSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  accountCode: z.string(),
  isShared: z.boolean(),
  regulationNo: z.string().nullable(),
  regulationCompanyName: z.string(),
}) satisfies z.ZodType<IAccountPostingUnlockedNotice>;

const composeUnlocked = (
  notice: IAccountPostingUnlockedNotice,
  formatDateTime: (moment: Date) => string,
): TMailContent => {
  const account = `${notice.isShared ? 'tài khoản dùng chung' : 'tài khoản'} ${notice.accountCode}`;
  const ground = notice.regulationNo
    ? `quy chế hạch toán kế toán ${notice.regulationNo} của ${notice.regulationCompanyName}.`
    : `một quy chế hạch toán kế toán của ${notice.regulationCompanyName}. Mở Finny để xem.`;
  return {
    subject: CONTROL_SUBJECT,
    text: `${notice.actor} vừa bỏ Khóa ghi sổ của ${account} lúc ${formatDateTime(new Date(notice.at))}, căn cứ ${ground} ${REVIEW}`,
  };
};

const policySchema = z.object({
  actor: z.string(),
  at: isoMoment,
  policyKey: z.enum(EAccountingPolicyKey),
  year: z.number().int(),
  companyName: z.string(),
}) satisfies z.ZodType<IPolicyChangedNotice>;

const settingSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  settingKey: z.enum(EControlSettingKey),
  companyName: z.string(),
  before: z.number(),
  after: z.number(),
}) satisfies z.ZodType<IControlSettingChangedNotice>;

const retentionSchema = z.object({
  actor: z.string(),
  at: isoMoment,
  voucherTypeName: z.string(),
}) satisfies z.ZodType<IVoucherRetentionChangedNotice>;

/**
 * FIN-02 Bảng 3.1 dòng 8, 14, 24, 25. The reason a user typed is never quoted (QT-84 d); the
 * threshold amount is not named either, only that the value left the one by law.
 */
export const composePolicyMail = (
  kind: string,
  payload: unknown,
  formatDateTime: (moment: Date) => string,
): TMailContent | null => {
  switch (kind) {
    case ENotificationKind.PolicyChangedControl: {
      const notice = policySchema.parse(payload);
      return {
        subject: CONTROL_SUBJECT,
        text: `${notice.actor} vừa đổi lựa chọn chính sách ${POLICY_LABELS[notice.policyKey]} năm ${notice.year} của ${notice.companyName} sang giá trị khác giá trị nạp sẵn lúc ${formatDateTime(new Date(notice.at))}. Mở Finny để xem lý do. ${REVIEW}`,
      };
    }
    case ENotificationKind.ControlSettingChangedControl: {
      const notice = settingSchema.parse(payload);
      const change = describeControlChange(notice.settingKey, notice.before, notice.after);
      return {
        subject: CONTROL_SUBJECT,
        text: `${notice.actor} vừa đổi tham số kiểm soát ${CONTROL_SETTING_LABELS[notice.settingKey]} của ${notice.companyName} ${change} lúc ${formatDateTime(new Date(notice.at))}. Mở Finny để xem lý do. ${REVIEW}`,
      };
    }
    case ENotificationKind.CeoOptionChangedControl: {
      const notice = settingSchema.parse(payload);
      const change = describeControlChange(notice.settingKey, notice.before, notice.after);
      return {
        subject: CONTROL_SUBJECT,
        text: `${notice.actor} vừa đổi ${CONTROL_SETTING_LABELS[notice.settingKey]} của ${notice.companyName} ${change} lúc ${formatDateTime(new Date(notice.at))}`,
      };
    }
    case ENotificationKind.AccountPostingUnlockedControl:
      return composeUnlocked(unlockedSchema.parse(payload), formatDateTime);
    case ENotificationKind.VoucherRetentionChangedControl: {
      const notice = retentionSchema.parse(payload);
      return {
        subject: CONTROL_SUBJECT,
        text: `${notice.actor} vừa đổi thời hạn lưu trữ của loại chứng từ ${notice.voucherTypeName} lúc ${formatDateTime(new Date(notice.at))}. Mở Finny để xem thời hạn mới. ${REVIEW}`,
      };
    }
    default:
      return null;
  }
};
