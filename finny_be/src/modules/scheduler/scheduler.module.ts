import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { StorageModule } from '../../storage/storage.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { CustodiansModule } from '../custodians/custodians.module';
import { JournalModule } from '../journal/journal.module';
import { LarkAccountsModule } from '../lark-accounts/lark-accounts.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { JobFailureModule } from './job-failure.module';
import { JobRunnerService } from './job-runner.service';
import { LedgerCheckJobService } from './ledger-check-job.service';
import { MonthlyReportJobService } from './monthly-report-job.service';
import { ResignationJobService } from './resignation-job.service';
import { RetentionJobService } from './retention-job.service';
import { SchedulerCronService } from './scheduler-cron.service';

/**
 * The jobs Finny runs on its own: 00:00, 02:00 and the monthly report (FIN-01 system-jobs), 23:00
 * (FIN-13 system-jobs).
 */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    CryptoModule,
    StorageModule,
    AuditLogModule,
    AuthModule,
    NotificationsModule,
    LarkAccountsModule,
    SessionsModule,
    CustodiansModule,
    JobFailureModule,
    JournalModule,
  ],
  providers: [
    JobRunnerService,
    ResignationJobService,
    RetentionJobService,
    MonthlyReportJobService,
    LedgerCheckJobService,
    SchedulerCronService,
  ],
  exports: [
    SchedulerCronService,
    ResignationJobService,
    RetentionJobService,
    MonthlyReportJobService,
    LedgerCheckJobService,
  ],
})
export class SchedulerModule {}
