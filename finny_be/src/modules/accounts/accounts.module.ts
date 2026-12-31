import { forwardRef, Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AccountingRegulationsModule } from '../accounting-regulations/accounting-regulations.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { RecordHistoryModule } from '../audit-log/record-history.module';
import { AuthModule } from '../auth/auth.module';
import { DefaultAccountsModule } from '../default-accounts/default-accounts.module';
import { JournalModule } from '../journal/journal.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SampleEntriesModule } from '../sample-entries/sample-entries.module';
import { UsersModule } from '../users/users.module';
import { AccountBalanceService } from './account-balance.service';
import { AccountCashUseService } from './account-cash-use.service';
import { AccountChainsModule } from './account-chains.module';
import { AccountControlNoticesService } from './account-control-notices.service';
import { AccountLinksService } from './account-links.service';
import { AccountReadsService } from './account-reads.service';
import { AccountStatusService } from './account-status.service';
import { AccountUsabilityService } from './account-usability.service';
import { AccountVersionsService } from './account-versions.service';
import { AccountWritesService } from './account-writes.service';
import { AccountsController } from './accounts.controller';

/** "Hệ thống tài khoản" (FIN-02 UC 4.1, 4.2). */
@Module({
  imports: [
    RecordHistoryModule,
    UsersModule,
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    AccountingRegulationsModule,
    AccountChainsModule,
    JournalModule,
    forwardRef(() => SampleEntriesModule),
    forwardRef(() => DefaultAccountsModule),
  ],
  controllers: [AccountsController],
  providers: [
    AccountReadsService,
    AccountWritesService,
    AccountStatusService,
    AccountCashUseService,
    AccountBalanceService,
    AccountControlNoticesService,
    AccountLinksService,
    AccountUsabilityService,
    AccountVersionsService,
  ],
  exports: [AccountLinksService, AccountChainsModule, AccountUsabilityService],
})
export class AccountsModule {}
