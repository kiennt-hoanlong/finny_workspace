import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccountingLookupsController } from './accounting-lookups.controller';
import { AccountingLookupsService } from './accounting-lookups.service';
import { AccountingOverviewController } from './accounting-overview.controller';
import { AccountingOverviewService } from './accounting-overview.service';
import { LedgerCatalogService } from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';

/** FIN-13: journal entries and the general ledger. */
@Module({
  imports: [AuditLogModule, NotificationsModule],
  controllers: [AccountingOverviewController, AccountingLookupsController],
  providers: [
    LedgerWriteService,
    LedgerCatalogService,
    AccountingOverviewService,
    AccountingLookupsService,
  ],
  exports: [LedgerWriteService, LedgerCatalogService],
})
export class JournalModule {}
