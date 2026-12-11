import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { InitialSetupService } from './initial-setup.service';

@Module({
  imports: [AuditLogModule, AuthModule, NotificationsModule, UsersModule],
  providers: [InitialSetupService],
  exports: [InitialSetupService],
})
export class SetupModule {}
