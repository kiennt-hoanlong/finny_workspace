import { Module } from '@nestjs/common';
import { CashFlowMappingLookupService } from './cash-flow-mapping-lookup.service';

/**
 * Apart from the screen of UC 4.19, so that FIN-13 and the sample transactions read the mapping
 * without a module that refers back to them.
 */
@Module({
  providers: [CashFlowMappingLookupService],
  exports: [CashFlowMappingLookupService],
})
export class CashFlowMappingLookupModule {}
