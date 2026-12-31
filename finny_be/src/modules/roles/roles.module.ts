import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { RecordHistoryModule } from '../audit-log/record-history.module';
import { AuthModule } from '../auth/auth.module';
import { CustodiansModule } from '../custodians/custodians.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UserAdminModule } from '../users/user-admin.module';
import { UsersModule } from '../users/users.module';
import { RoleAssignmentsController } from './role-assignments.controller';
import { RoleAssignmentsService } from './role-assignments.service';
import { RoleCompanyAccessService } from './role-company-access.service';
import { RoleDefinitionsService } from './role-definitions.service';
import { RoleDirectoryService } from './role-directory.service';
import { RoleMatrixService } from './role-matrix.service';
import { RoleRemovalsService } from './role-removals.service';
import { RolesController } from './roles.controller';

/** Roles and the permission matrix (FIN-01 UC 4.9 to 4.11). */
@Module({
  imports: [
    RecordHistoryModule,
    UserAdminModule,
    UsersModule,
    AuthModule,
    SessionsModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    CustodiansModule,
  ],
  controllers: [RoleAssignmentsController, RolesController],
  providers: [
    RoleCompanyAccessService,
    RoleDirectoryService,
    RoleAssignmentsService,
    RoleRemovalsService,
    RoleMatrixService,
    RoleDefinitionsService,
  ],
  exports: [RoleCompanyAccessService],
})
export class RolesModule {}
