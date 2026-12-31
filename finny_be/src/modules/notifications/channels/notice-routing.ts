import { ENoticeGroup } from '@finny/shared';
import { ENotificationKind, TNotificationKind } from '../notification-kinds';
import { ENoticeChannel, TNoticeChannel } from './notice-channel';

/**
 * The only place that says which service carries what. A kind may go through several: sending a
 * notice through one more service, moving it, or replacing a service by a new one, is a change
 * here and nowhere in the modules that record notices.
 *
 * As it stands: what FIN-04 sends itself goes through Lark only; every other notice goes by email
 * as before and through Lark as well, but for the few that only an email can deliver.
 */

const { Approval, Control, Info, Task } = ENoticeGroup;

/** Every kind whose name says it is a control notice is of the group Kiểm soát. */
const CONTROL_PREFIX = 'CONTROL_';

/**
 * The group of each kind that is not a control notice (FIN-04 "Nhóm thông báo và kênh gửi", the
 * column "Dùng cho"). A kind without a group does not go through Lark.
 */
const GROUPS: Partial<Record<TNotificationKind, ENoticeGroup>> = {
  // What FIN-04 sends itself ("Tin do FIN-04 gửi", dòng 7, 11, 9).
  [ENotificationKind.LarkLinkEnded]: Info,
  [ENotificationKind.LarkLinkConfirmed]: Info,
  [ENotificationKind.NoticeFailed]: Task,
  // "Các tin Lark khác của FIN-01", and a background job that failed or got stuck.
  [ENotificationKind.TemporaryLock]: Task,
  [ENotificationKind.RepeatedWrongPasswords]: Task,
  [ENotificationKind.PasswordChanged]: Task,
  [ENotificationKind.ResignationRecorded]: Task,
  // FIN-01 Bảng 3.3c: something to do about a head, an advance, or an account to unlock.
  [ENotificationKind.DepartmentHeadWithoutRole]: Task,
  [ENotificationKind.LeaverAdvance]: Task,
  [ENotificationKind.ResignationMistaken]: Task,
  [ENotificationKind.JobFailed]: Task,
  [ENotificationKind.CustodianRoleRemoved]: Task,
  [ENotificationKind.CustodianIneligible]: Task,
  // FIN-03: a request waits for the recipient, or was refused; then the reminders about MISA.
  [ENotificationKind.PartnerCodeChangeTurn]: Approval,
  [ENotificationKind.PartnerCodeChangeReminder]: Approval,
  [ENotificationKind.PartnerCodeChangeRejected]: Approval,
  [ENotificationKind.PartnerMergeMisaReminder]: Task,
  [ENotificationKind.PartnerCodeChangeMisaReminder]: Task,
  // FIN-13.
  [ENotificationKind.ReconciliationDiscrepancy]: Task,
  [ENotificationKind.LedgerTamperAdmin]: Task,
  [ENotificationKind.ReconciliationRunFailed]: Task,
  // FIN-21: the decision, to who asked.
  [ENotificationKind.ApprovalDecided]: Approval,
  // FIN-02: the cash sources and the periods.
  [ENotificationKind.CashSourceCustodianAssigned]: Task,
  [ENotificationKind.CashSourceCustodianReleased]: Task,
  [ENotificationKind.CashSourceMaxBalanceChanged]: Task,
  [ENotificationKind.CashSourceCustodianChangeExpired]: Approval,
  [ENotificationKind.PeriodReopenExpired]: Approval,
  [ENotificationKind.PeriodReopenExpiredDecider]: Info,
  [ENotificationKind.PeriodRelockReminder]: Task,
};

/**
 * The kinds that stay on email alone, because Lark cannot deliver them: a message for an address
 * that is not the recipient's login email (the address just replaced, the private addresses of an
 * employee), for someone who was just locked out, or one whose text is a whole report.
 */
const EMAIL_ONLY: ReadonlySet<string> = new Set<TNotificationKind>([
  ENotificationKind.TemporaryPassword,
  ENotificationKind.EmailChanged,
  ENotificationKind.AccountLocked,
  ENotificationKind.PayrollAccountChanged,
  ENotificationKind.MonthlyReport,
]);

/**
 * The kinds that do not go by email as well: what FIN-04 sends itself is about Lark, and two of
 * them must reach a Lark account that is not their recipient's any more, or not yet.
 */
const LARK_ONLY: ReadonlySet<string> = new Set<TNotificationKind>([
  ENotificationKind.LarkLinkChangedControl,
  ENotificationKind.LarkLinkEnded,
  ENotificationKind.LarkLinkConfirmed,
  ENotificationKind.NoticeFailed,
]);

const KINDS: ReadonlySet<string> = new Set(Object.values(ENotificationKind));

/**
 * A temporary password has to reach someone who cannot sign in to anything of Finny yet
 * (FIN-01 QT-04).
 */
export const TEMPORARY_PASSWORD_CHANNEL: TNoticeChannel = ENoticeChannel.Email;

/** The service that sends a notice of `notification_outbox`. */
export const OUTBOX_CHANNEL: TNoticeChannel = ENoticeChannel.Email;

/** The group of a kind that goes through Lark, `null` for a kind that does not. */
export const findLarkGroupOf = (kind: string): ENoticeGroup | null => {
  if (EMAIL_ONLY.has(kind) || !KINDS.has(kind)) {
    return null;
  }
  const group = (GROUPS as Partial<Record<string, ENoticeGroup>>)[kind];
  return group ?? (kind.startsWith(CONTROL_PREFIX) ? Control : null);
};

/** Every service a notice of this kind goes through. A kind nothing names goes by email. */
export const findChannelsOf = (kind: string): TNoticeChannel[] => [
  ...(LARK_ONLY.has(kind) ? [] : [OUTBOX_CHANNEL]),
  ...(findLarkGroupOf(kind) === null ? [] : [ENoticeChannel.Lark]),
];
