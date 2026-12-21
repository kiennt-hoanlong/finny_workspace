import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { CustodiansModule } from '../custodians/custodians.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RolesModule } from '../roles/roles.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UserAdminModule } from '../users/user-admin.module';
import { AccessReviewController } from './access-review.controller';
import { AccessReviewService } from './access-review.service';
import { LoginAttemptReviewService } from './login-attempt-review.service';
import { SessionReviewService } from './session-review.service';

/** "Rà soát quyền" and "Phiên đăng nhập" (FIN-01 UC 4.12). */
@Module({
  imports: [
    RolesModule,
    UserAdminModule,
    SessionsModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    CustodiansModule,
  ],
  controllers: [AccessReviewController],
  providers: [AccessReviewService, SessionReviewService, LoginAttemptReviewService],
})
export class AccessReviewModule {}
