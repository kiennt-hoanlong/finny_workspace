import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { ApprovalsModule } from '../approvals/approvals.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { FilesModule } from '../files/files.module';
import { JournalModule } from '../journal/journal.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { FiscalYearFilesService } from './fiscal-year-files.service';
import { FiscalYearNoticesService } from './fiscal-year-notices.service';
import { FiscalYearReadsService } from './fiscal-year-reads.service';
import { FiscalYearWritesService } from './fiscal-year-writes.service';
import { FiscalYearsController } from './fiscal-years.controller';
import { FsIssueDateApprovalHandler } from './fs-issue-date.approval-handler';

/** "Năm và kỳ" (FIN-02 UC 4.3). */
@Module({
  imports: [
    UsersModule,
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    ApprovalsModule,
    NotificationsModule,
    StorageModule,
    FilesModule,
    JournalModule,
  ],
  controllers: [FiscalYearsController],
  providers: [
    FiscalYearReadsService,
    FiscalYearWritesService,
    FiscalYearFilesService,
    FiscalYearNoticesService,
    FsIssueDateApprovalHandler,
  ],
})
export class FiscalYearsModule {}
