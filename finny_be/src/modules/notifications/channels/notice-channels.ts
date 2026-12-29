import { Injectable } from '@nestjs/common';
import { EmailNoticeChannel } from './email-notice.channel';
import { LarkNoticeChannel } from './lark-notice.channel';
import { NoticeChannel, TNoticeChannel } from './notice-channel';

/** Every channel the application has, by name. A new service is one more parameter here. */
@Injectable()
export class NoticeChannels {
  private readonly byName: ReadonlyMap<TNoticeChannel, NoticeChannel>;

  constructor(email: EmailNoticeChannel, lark: LarkNoticeChannel) {
    this.byName = new Map([email, lark].map((channel) => [channel.name, channel]));
  }

  get(name: TNoticeChannel): NoticeChannel {
    const channel = this.byName.get(name);
    if (!channel) {
      throw new Error(`No notice channel is named "${name}"`);
    }
    return channel;
  }
}
