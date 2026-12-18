import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccountingOverviewController } from './accounting-overview.controller';
import { AccountingOverviewService } from './accounting-overview.service';
import { LedgerWriteService } from './ledger-write.service';

/** FIN-13: journal entries and the general ledger. */
@Module({
  imports: [AuditLogModule, NotificationsModule],
  controllers: [AccountingOverviewController],
  providers: [LedgerWriteService, AccountingOverviewService],
  exports: [LedgerWriteService],
})
export class JournalModule {}
