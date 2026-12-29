import { Module } from '@nestjs/common';
import { LarkModule } from '../../lark/lark.module';
import { UsersModule } from '../users/users.module';
import { EmailNoticeChannel } from './channels/email-notice.channel';
import { LarkNoticeChannel } from './channels/lark-notice.channel';
import { NoticeChannels } from './channels/notice-channels';
import { ControlRecipientsService } from './control-recipients.service';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [UsersModule, LarkModule],
  providers: [
    EmailNoticeChannel,
    LarkNoticeChannel,
    NoticeChannels,
    NotificationsService,
    ControlRecipientsService,
  ],
  exports: [NotificationsService, ControlRecipientsService],
})
export class NotificationsModule {}
