import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UserAdminModule } from '../users/user-admin.module';
import { UsersModule } from '../users/users.module';
import { AdminCommandService } from './admin-command.service';
import { UnlockJobService } from './unlock-job.service';

@Module({
  imports: [
    AuditLogModule,
    AuthModule,
    NotificationsModule,
    SessionsModule,
    UsersModule,
    UserAdminModule,
  ],
  providers: [AdminCommandService, UnlockJobService],
  exports: [AdminCommandService],
})
export class AdminCommandModule {}
