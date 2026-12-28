import { forwardRef, Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AccountsModule } from '../accounts/accounts.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { CashFlowMappingLookupModule } from '../cash-flow-mappings/cash-flow-mapping-lookup.module';
import { ExpenseItemsModule } from '../expense-items/expense-items.module';
import { VoucherTypesModule } from '../voucher-types/voucher-types.module';
import { SampleEntriesController } from './sample-entries.controller';
import { SampleEntryReadsService } from './sample-entry-reads.service';
import { SampleEntryStaleService } from './sample-entry-stale.service';
import { SampleEntryStatusService } from './sample-entry-status.service';
import { SampleEntryWritesService } from './sample-entry-writes.service';

/**
 * "Nghiệp vụ mẫu" (FIN-02 UC 4.11). The chart of accounts reads the entries on an account (UC 4.2
 * nhánh 1c) and the entries read accounts: the two modules refer to each other.
 */
@Module({
  imports: [
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    forwardRef(() => AccountsModule),
    VoucherTypesModule,
    ExpenseItemsModule,
    CashFlowMappingLookupModule,
  ],
  controllers: [SampleEntriesController],
  providers: [
    SampleEntryReadsService,
    SampleEntryStaleService,
    SampleEntryWritesService,
    SampleEntryStatusService,
  ],
  exports: [SampleEntryReadsService],
})
export class SampleEntriesModule {}
