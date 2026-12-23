import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AccountsModule } from '../accounts/accounts.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { SampleEntriesModule } from '../sample-entries/sample-entries.module';
import { CashFlowMappingFactsService } from './cash-flow-mapping-facts.service';
import { CashFlowMappingLookupModule } from './cash-flow-mapping-lookup.module';
import { CashFlowMappingReadsService } from './cash-flow-mapping-reads.service';
import { CashFlowMappingWritesService } from './cash-flow-mapping-writes.service';
import { CashFlowMappingsController } from './cash-flow-mappings.controller';

/** "Nối lưu chuyển tiền" (FIN-02 UC 4.19). */
@Module({
  imports: [
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    AccountsModule,
    SampleEntriesModule,
    CashFlowMappingLookupModule,
  ],
  controllers: [CashFlowMappingsController],
  providers: [
    CashFlowMappingReadsService,
    CashFlowMappingFactsService,
    CashFlowMappingWritesService,
  ],
})
export class CashFlowMappingsModule {}
