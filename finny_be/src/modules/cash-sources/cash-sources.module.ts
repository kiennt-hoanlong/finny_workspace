import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { ApprovalsModule } from '../approvals/approvals.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { FilesModule } from '../files/files.module';
import { JournalModule } from '../journal/journal.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CashSourceApprovalsService } from './cash-source-approvals.service';
import { CashSourceBalanceService } from './cash-source-balance.service';
import { CashSourceReadsService } from './cash-source-reads.service';
import { CashSourceVersionsService } from './cash-source-versions.service';
import { CashSourceWritesService } from './cash-source-writes.service';
import { CashSourcesController } from './cash-sources.controller';

/** "Nguồn tiền" (FIN-02 UC 4.16); its four changes wait for the CEO in ApprovalsModule. */
@Module({
  imports: [
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    StorageModule,
    FilesModule,
    ApprovalsModule,
    JournalModule,
  ],
  controllers: [CashSourcesController],
  providers: [
    CashSourceReadsService,
    CashSourceVersionsService,
    CashSourceBalanceService,
    CashSourceWritesService,
    CashSourceApprovalsService,
  ],
  exports: [CashSourceReadsService],
})
export class CashSourcesModule {}
