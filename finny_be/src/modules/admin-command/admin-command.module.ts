import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UserAdminModule } from '../users/user-admin.module';
import { UsersModule } from '../users/users.module';
import { AdminCommandPasswordService } from './admin-command-password.service';
import { AdminCommandService } from './admin-command.service';
import { AssignCeoJobService } from './assign-ceo-job.service';
import { ReissuePasswordJobService } from './reissue-password-job.service';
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
  providers: [
    AdminCommandService,
    AdminCommandPasswordService,
    UnlockJobService,
    ReissuePasswordJobService,
    AssignCeoJobService,
  ],
  exports: [AdminCommandService],
})
export class AdminCommandModule {}
