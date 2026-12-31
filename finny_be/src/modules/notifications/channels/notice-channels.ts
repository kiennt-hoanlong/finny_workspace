import { Injectable } from '@nestjs/common';
import { EmailNoticeChannel } from './email-notice.channel';
import { LarkNoticeChannel } from './lark-notice.channel';
import { NoticeChannel, QueuedNoticeChannel, TNoticeChannel } from './notice-channel';

/**
 * Every channel the application has, by name. A channel either sends a notice at once
 * (`NoticeChannel`) or takes notices from the queue (`QueuedNoticeChannel`). A new service is one
 * more parameter here.
 */
@Injectable()
export class NoticeChannels {
  private readonly direct: ReadonlyMap<TNoticeChannel, NoticeChannel>;

  private readonly queued: ReadonlyMap<TNoticeChannel, QueuedNoticeChannel>;

  constructor(email: EmailNoticeChannel, lark: LarkNoticeChannel) {
    this.direct = new Map([[email.name, email]]);
    this.queued = new Map([[lark.name, lark]]);
  }

  /** The channel that sends at once. */
  get(name: TNoticeChannel): NoticeChannel {
    const channel = this.direct.get(name);
    if (!channel) {
      throw new Error(`No notice channel named "${name}" sends at once`);
    }
    return channel;
  }

  /** The channel the queue sends through, `null` when notices of this channel are sent at once. */
  findQueued(name: string): QueuedNoticeChannel | null {
    return this.queued.get(name as TNoticeChannel) ?? null;
  }
}
