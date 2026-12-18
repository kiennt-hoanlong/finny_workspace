import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { LedgerWriteService } from './ledger-write.service';

/** FIN-13: journal entries and the general ledger. */
@Module({
  imports: [AuditLogModule, NotificationsModule],
  providers: [LedgerWriteService],
  exports: [LedgerWriteService],
})
export class JournalModule {}
