import { Module } from '@nestjs/common';
import { ScheduledJobsModule } from '../../common/jobs/scheduled-jobs.module';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { ControlSettingValuesModule } from '../control-settings/control-setting-values.module';
import { FilesModule } from '../files/files.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ApprovalHandlerRegistry } from './approval-handlers';
import { ApprovalRemindersService } from './approval-reminders.service';
import { ApprovalsController } from './approvals.controller';
import { ApprovalsService } from './approvals.service';

/** "Xác nhận của Tổng giám đốc" (FIN-21 UC 4.9): the changes of Bảng 4.9 wait here. */
@Module({
  imports: [
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    StorageModule,
    FilesModule,
    ScheduledJobsModule,
    ControlSettingValuesModule,
  ],
  controllers: [ApprovalsController],
  providers: [ApprovalsService, ApprovalHandlerRegistry, ApprovalRemindersService],
  exports: [ApprovalsService, ApprovalHandlerRegistry],
})
export class ApprovalsModule {}
