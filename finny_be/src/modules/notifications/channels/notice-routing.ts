import { TNotificationKind } from '../notification-kinds';
import { ENoticeChannel, TNoticeChannel } from './notice-channel';

/**
 * The only place that says which service carries what. Moving a notice to another service, or
 * replacing a service by a new one, is a change here and nowhere in the modules that record
 * notices.
 */

/** Where a notice goes when nothing below says otherwise. */
const DEFAULT_CHANNEL: TNoticeChannel = ENoticeChannel.Email;

/** The kinds that left the default: add a kind here to send it through another service. */
const CHANNEL_BY_KIND: Partial<Record<TNotificationKind, TNoticeChannel>> = {};

/**
 * A temporary password has to reach someone who cannot sign in to anything of Finny yet
 * (FIN-01 QT-04).
 */
export const TEMPORARY_PASSWORD_CHANNEL: TNoticeChannel = ENoticeChannel.Email;

export const findChannelOf = (kind: string): TNoticeChannel =>
  (CHANNEL_BY_KIND as Partial<Record<string, TNoticeChannel>>)[kind] ?? DEFAULT_CHANNEL;
