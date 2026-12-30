import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { CustodiansModule } from '../custodians/custodians.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UserAdminModule } from '../users/user-admin.module';
import { UsersModule } from '../users/users.module';
import { AdminCommandService } from './admin-command.service';
import { AssignCeoJobService } from './assign-ceo-job.service';
import { GrantAdminJobService } from './grant-admin-job.service';
import { ReissuePasswordJobService } from './reissue-password-job.service';
import { RoleChangeService } from './role-change.service';
import { UnlockJobService } from './unlock-job.service';

@Module({
  imports: [
    AuditLogModule,
    AuthModule,
    CustodiansModule,
    NotificationsModule,
    SessionsModule,
    UsersModule,
    UserAdminModule,
  ],
  providers: [
    AdminCommandService,
    RoleChangeService,
    UnlockJobService,
    ReissuePasswordJobService,
    GrantAdminJobService,
    AssignCeoJobService,
  ],
  exports: [AdminCommandService],
})
export class AdminCommandModule {}
