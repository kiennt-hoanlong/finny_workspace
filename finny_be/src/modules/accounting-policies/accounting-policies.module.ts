import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AccountingRegulationsModule } from '../accounting-regulations/accounting-regulations.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { JournalModule } from '../journal/journal.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccountingPoliciesController } from './accounting-policies.controller';
import { PolicyReadsService } from './policy-reads.service';
import { PolicyWritesService } from './policy-writes.service';

/**
 * "Lựa chọn chính sách" (FIN-02 UC 4.7). Other modules read the values in force of a year
 * through `PolicyReadsService.findValues` (QT-36 f).
 */
@Module({
  imports: [
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    AccountingRegulationsModule,
    JournalModule,
  ],
  controllers: [AccountingPoliciesController],
  providers: [PolicyReadsService, PolicyWritesService],
  exports: [PolicyReadsService],
})
export class AccountingPoliciesModule {}
