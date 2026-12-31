import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { RecordHistoryModule } from '../audit-log/record-history.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { DepartmentNoticesService } from './department-notices.service';
import { DepartmentStatusService } from './department-status.service';
import { DepartmentTreeService } from './department-tree.service';
import { DepartmentVersionsService } from './department-versions.service';
import { DepartmentWritesService } from './department-writes.service';
import { DepartmentsController } from './departments.controller';

/** "Phòng ban" (FIN-01 UC 4.7). */
@Module({
  imports: [
    RecordHistoryModule,
    UsersModule,
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
  ],
  controllers: [DepartmentsController],
  providers: [
    DepartmentTreeService,
    DepartmentWritesService,
    DepartmentStatusService,
    DepartmentVersionsService,
    DepartmentNoticesService,
  ],
})
export class DepartmentsModule {}
