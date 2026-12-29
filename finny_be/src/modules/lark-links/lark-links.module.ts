import { Module } from '@nestjs/common';
import { LarkModule } from '../../lark/lark.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { LarkAccountsModule } from '../lark-accounts/lark-accounts.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UserAdminModule } from '../users/user-admin.module';
import { LarkLinkChangesService } from './lark-link-changes.service';
import { LarkLinkRequestsService } from './lark-link-requests.service';
import { LarkLinkingService } from './lark-linking.service';
import { LarkLinksController } from './lark-links.controller';

/** "Liên kết tài khoản Lark" (FIN-04 UC-03): linking, changing and removing a user's Lark account. */
@Module({
  imports: [
    LarkModule,
    LarkAccountsModule,
    NotificationsModule,
    SessionsModule,
    AuditLogModule,
    AccessControlModule,
    UserAdminModule,
  ],
  controllers: [LarkLinksController],
  providers: [LarkLinkRequestsService, LarkLinkChangesService, LarkLinkingService],
  exports: [LarkLinkChangesService],
})
export class LarkLinksModule {}
