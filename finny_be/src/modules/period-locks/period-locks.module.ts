import { Module } from '@nestjs/common';
import { ScheduledJobsModule } from '../../common/jobs/scheduled-jobs.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { ApprovalsModule } from '../approvals/approvals.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { ControlSettingValuesModule } from '../control-settings/control-setting-values.module';
import { JournalModule } from '../journal/journal.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PeriodFactsService } from './period-facts.service';
import { PeriodHistoryService } from './period-history.service';
import { PeriodListService } from './period-list.service';
import { PeriodLockService } from './period-lock.service';
import { FiscalYearPeriodsController, PeriodLocksController } from './period-locks.controller';
import { PeriodNoticesService } from './period-notices.service';
import { PeriodReopenApprovalHandler } from './period-reopen.approval-handler';
import { PeriodReopenService } from './period-reopen.service';
import { WeeklyReminderJobService } from './weekly-reminder-job.service';

/** Locking and reopening periods, their history and "Kiểm tra sổ" (FIN-02 UC 4.4). */
@Module({
  imports: [
    AccessControlModule,
    ApprovalsModule,
    AuditLogModule,
    AuthModule,
    ControlSettingValuesModule,
    JournalModule,
    NotificationsModule,
    ScheduledJobsModule,
  ],
  controllers: [FiscalYearPeriodsController, PeriodLocksController],
  providers: [
    PeriodFactsService,
    PeriodListService,
    PeriodLockService,
    PeriodReopenService,
    PeriodReopenApprovalHandler,
    PeriodHistoryService,
    PeriodNoticesService,
    WeeklyReminderJobService,
  ],
})
export class PeriodLocksModule {}
