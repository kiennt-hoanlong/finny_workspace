import { ENoticeGroup } from '@finny/shared';
import { ENotificationKind, TNotificationKind } from '../notification-kinds';
import { ENoticeChannel, TNoticeChannel } from './notice-channel';

/**
 * The only place that says which service carries what. A kind may go through several: sending a
 * notice through one more service, moving it, or replacing a service by a new one, is a change
 * here and nowhere in the modules that record notices.
 */

/**
 * The kinds that go through Lark, each with its group (FIN-04 "Nhóm thông báo và kênh gửi"). A
 * kind that is not here does not go through Lark.
 */
const LARK_GROUPS: Partial<Record<TNotificationKind, ENoticeGroup>> = {
  [ENotificationKind.LarkLinkChangedControl]: ENoticeGroup.Control,
  [ENotificationKind.LarkLinkEnded]: ENoticeGroup.Info,
  [ENotificationKind.LarkLinkConfirmed]: ENoticeGroup.Info,
  [ENotificationKind.NoticeFailed]: ENoticeGroup.Task,
};

/**
 * The kinds that do not go by email as well: what FIN-04 sends itself is about Lark, and two of
 * them must reach a Lark account that is not their recipient's any more, or not yet.
 */
const NOT_BY_EMAIL: ReadonlySet<string> = new Set<TNotificationKind>([
  ENotificationKind.LarkLinkChangedControl,
  ENotificationKind.LarkLinkEnded,
  ENotificationKind.LarkLinkConfirmed,
  ENotificationKind.NoticeFailed,
]);

/**
 * A temporary password has to reach someone who cannot sign in to anything of Finny yet
 * (FIN-01 QT-04).
 */
export const TEMPORARY_PASSWORD_CHANNEL: TNoticeChannel = ENoticeChannel.Email;

/** The service that sends a notice of `notification_outbox`. */
export const OUTBOX_CHANNEL: TNoticeChannel = ENoticeChannel.Email;

/** The group of a kind that goes through Lark, `null` for a kind that does not. */
export const findLarkGroupOf = (kind: string): ENoticeGroup | null =>
  (LARK_GROUPS as Partial<Record<string, ENoticeGroup>>)[kind] ?? null;

/** Every service a notice of this kind goes through. A kind nothing names goes by email. */
export const findChannelsOf = (kind: string): TNoticeChannel[] => [
  ...(NOT_BY_EMAIL.has(kind) ? [] : [OUTBOX_CHANNEL]),
  ...(findLarkGroupOf(kind) === null ? [] : [ENoticeChannel.Lark]),
];
