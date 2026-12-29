import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { CustodiansModule } from '../custodians/custodians.module';
import { LarkAccountsModule } from '../lark-accounts/lark-accounts.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { TemporaryPasswordMailService } from './temporary-password-mail.service';
import { UserAccountsService } from './user-accounts.service';
import { UserDirectoryService } from './user-directory.service';
import { UserEditsService } from './user-edits.service';
import { UserHistoryService } from './user-history.service';
import { UserLocksService } from './user-locks.service';
import { UserScopeService } from './user-scope.service';
import { UserStandingService } from './user-standing.service';
import { UsersController } from './users.controller';
import { UsersModule } from './users.module';

/**
 * The routes of `/users` (FIN-01 UC 4.4, 4.5). A module of its own, next to `UsersModule`: it
 * needs the auth and notification modules, which import `UsersModule` for the account data.
 */
@Module({
  imports: [
    UsersModule,
    AuthModule,
    SessionsModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    LarkAccountsModule,
    CustodiansModule,
  ],
  controllers: [UsersController],
  providers: [
    UserScopeService,
    UserStandingService,
    UserDirectoryService,
    UserHistoryService,
    UserAccountsService,
    UserEditsService,
    UserLocksService,
    TemporaryPasswordMailService,
  ],
  exports: [UserScopeService, TemporaryPasswordMailService],
})
export class UserAdminModule {}
