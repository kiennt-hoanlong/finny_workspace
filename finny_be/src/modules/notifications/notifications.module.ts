import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { ControlRecipientsService } from './control-recipients.service';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [UsersModule],
  providers: [NotificationsService, ControlRecipientsService],
  exports: [NotificationsService, ControlRecipientsService],
})
export class NotificationsModule {}
