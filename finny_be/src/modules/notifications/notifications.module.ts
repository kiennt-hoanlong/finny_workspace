import { Module } from '@nestjs/common';
import { LarkModule } from '../../lark/lark.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { LarkAccountsModule } from '../lark-accounts/lark-accounts.module';
import { UsersModule } from '../users/users.module';
import { EmailNoticeChannel } from './channels/email-notice.channel';
import { LarkNoticeChannel } from './channels/lark-notice.channel';
import { NoticeChannels } from './channels/notice-channels';
import { ControlRecipientsService } from './control-recipients.service';
import { NoticeTargetsService } from './notice-targets.service';
import { NotificationsService } from './notifications.service';
import { LarkSendStateService } from './queue/lark-send-state.service';
import { NoticeFollowUpsService } from './queue/notice-follow-ups.service';
import { NoticeQueueService } from './queue/notice-queue.service';
import { NoticeRecorderService } from './queue/notice-recorder.service';
import { NoticeSenderService } from './queue/notice-sender.service';
import { NoticeSettings } from './queue/notice-settings';
import { NoticeStoreService } from './queue/notice-store.service';

@Module({
  imports: [UsersModule, LarkModule, LarkAccountsModule, AuditLogModule],
  providers: [
    EmailNoticeChannel,
    LarkNoticeChannel,
    NoticeChannels,
    NoticeSettings,
    NoticeStoreService,
    LarkSendStateService,
    NoticeRecorderService,
    NoticeFollowUpsService,
    NoticeSenderService,
    NoticeQueueService,
    NotificationsService,
    ControlRecipientsService,
    NoticeTargetsService,
  ],
  exports: [
    NoticeTargetsService,
    NoticeRecorderService,
    NotificationsService,
    ControlRecipientsService,
    NoticeQueueService,
    NoticeSenderService,
    NoticeSettings,
    NoticeStoreService,
    LarkSendStateService,
  ],
})
export class NotificationsModule {}
