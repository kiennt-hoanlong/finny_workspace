import { ENoticeGroup } from '@finny/shared';
import { ENotificationKind, TNotificationKind } from '../notification-kinds';
import { ENoticeChannel } from './notice-channel';
import {
  findChannelsOf,
  findLarkGroupOf,
  OUTBOX_CHANNEL,
  TEMPORARY_PASSWORD_CHANNEL,
} from './notice-routing';

const { Email, Lark } = ENoticeChannel;
const OWN_KINDS: TNotificationKind[] = [
  ENotificationKind.LarkLinkChangedControl,
  ENotificationKind.LarkLinkEnded,
  ENotificationKind.LarkLinkConfirmed,
  ENotificationKind.NoticeFailed,
];
const EMAIL_ONLY_KINDS: TNotificationKind[] = [
  ENotificationKind.TemporaryPassword,
  ENotificationKind.EmailChanged,
  ENotificationKind.AccountLocked,
  ENotificationKind.PayrollAccountChanged,
  ENotificationKind.MonthlyReport,
];

describe('notice routing', () => {
  it('sends what FIN-04 sends itself through Lark only', () => {
    OWN_KINDS.forEach((kind) => {
      expect(findChannelsOf(kind)).toEqual([Lark]);
    });
  });

  it('gives each of those kinds the group of "Tin do FIN-04 gửi"', () => {
    expect(OWN_KINDS.map(findLarkGroupOf)).toEqual([
      ENoticeGroup.Control,
      ENoticeGroup.Info,
      ENoticeGroup.Info,
      ENoticeGroup.Task,
    ]);
  });

  it('keeps on email alone what only an email can deliver', () => {
    EMAIL_ONLY_KINDS.forEach((kind) => {
      expect(findChannelsOf(kind)).toEqual([Email]);
    });
  });

  it('sends every other notice by email as before, and through Lark as well', () => {
    const others = Object.values(ENotificationKind).filter(
      (kind) => !OWN_KINDS.includes(kind) && !EMAIL_ONLY_KINDS.includes(kind),
    );

    expect(others.length).toBeGreaterThan(60);
    others.forEach((kind) => {
      expect([kind, findChannelsOf(kind)]).toEqual([kind, [Email, Lark]]);
    });
  });

  it('puts every control notice in the group Kiểm soát', () => {
    const control = Object.values(ENotificationKind).filter((kind) => kind.startsWith('CONTROL_'));

    expect(control.length).toBeGreaterThan(40);
    control.forEach((kind) => {
      expect(findLarkGroupOf(kind)).toBe(ENoticeGroup.Control);
    });
  });

  it.each([
    [ENotificationKind.PartnerCodeChangeTurn, ENoticeGroup.Approval],
    [ENotificationKind.ApprovalDecided, ENoticeGroup.Approval],
    [ENotificationKind.PartnerCodeChangeMisaReminder, ENoticeGroup.Task],
    [ENotificationKind.ReconciliationDiscrepancy, ENoticeGroup.Task],
    [ENotificationKind.JobFailed, ENoticeGroup.Task],
    [ENotificationKind.DepartmentHeadWithoutRole, ENoticeGroup.Task],
    [ENotificationKind.LeaverAdvance, ENoticeGroup.Task],
    [ENotificationKind.ResignationMistaken, ENoticeGroup.Task],
    [ENotificationKind.PeriodReopenExpiredDecider, ENoticeGroup.Info],
  ])('puts %s in the group %s', (kind, group) => {
    expect(findLarkGroupOf(kind)).toBe(group);
  });

  it('sends a kind it does not know by mail', () => {
    expect(findChannelsOf('NOT_A_KIND')).toEqual([Email]);
    expect(findLarkGroupOf('CONTROL_NOT_A_KIND')).toBeNull();
  });

  it('sends a temporary password and the notices of the outbox by mail', () => {
    expect(TEMPORARY_PASSWORD_CHANNEL).toBe(Email);
    expect(OUTBOX_CHANNEL).toBe(Email);
  });
});
