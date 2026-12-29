import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { NoticeAccessService } from './notice-access.service';
import { NoticeOpeningService } from './notice-opening.service';
import { NoticeResendService } from './notice-resend.service';
import { NoticeWarningsService } from './notice-warnings.service';
import { SentNoticesController } from './sent-notices.controller';
import { SentNoticesService } from './sent-notices.service';

/** "Thông báo đã gửi" (FIN-04 UC-02): the list, sending again, and the two warnings. */
@Module({
  imports: [NotificationsModule, AccessControlModule, AuditLogModule],
  controllers: [SentNoticesController],
  providers: [
    NoticeAccessService,
    SentNoticesService,
    NoticeResendService,
    NoticeWarningsService,
    NoticeOpeningService,
  ],
})
export class SentNoticesModule {}
