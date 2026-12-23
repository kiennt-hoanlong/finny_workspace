import { Module } from '@nestjs/common';
import { AccountChainsModule } from '../accounts/account-chains.module';
import { ReportLineLookupModule } from '../report-lines/report-line-lookup.module';
import { CashFlowMappingLookupService } from './cash-flow-mapping-lookup.service';

/**
 * Apart from the screen of UC 4.19, so that FIN-13 and the sample transactions read the mapping
 * without a module that refers back to them.
 */
@Module({
  imports: [AccountChainsModule, ReportLineLookupModule],
  providers: [CashFlowMappingLookupService],
  exports: [CashFlowMappingLookupService],
})
export class CashFlowMappingLookupModule {}
