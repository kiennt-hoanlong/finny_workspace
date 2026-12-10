import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { InitialSetupService } from './initial-setup.service';

@Module({
  imports: [AuditLogModule, NotificationsModule, UsersModule],
  providers: [InitialSetupService],
  exports: [InitialSetupService],
})
export class SetupModule {}
