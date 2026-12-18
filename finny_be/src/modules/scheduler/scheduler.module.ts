import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { StorageModule } from '../../storage/storage.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { CustodiansModule } from '../custodians/custodians.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { JobFailureService } from './job-failure.service';
import { JobRunnerService } from './job-runner.service';
import { MonthlyReportJobService } from './monthly-report-job.service';
import { ResignationJobService } from './resignation-job.service';
import { RetentionJobService } from './retention-job.service';
import { SchedulerCronService } from './scheduler-cron.service';

/** The jobs Finny runs on its own: 00:00, 02:00 and the monthly report (FIN-01 system-jobs). */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    CryptoModule,
    StorageModule,
    AuditLogModule,
    AuthModule,
    NotificationsModule,
    SessionsModule,
    CustodiansModule,
  ],
  providers: [
    JobFailureService,
    JobRunnerService,
    ResignationJobService,
    RetentionJobService,
    MonthlyReportJobService,
    SchedulerCronService,
  ],
  exports: [
    SchedulerCronService,
    ResignationJobService,
    RetentionJobService,
    MonthlyReportJobService,
  ],
})
export class SchedulerModule {}
