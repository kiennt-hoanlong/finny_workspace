import { Module } from '@nestjs/common';
import { JournalModule } from '../journal/journal.module';
import { NumberingReadsService } from './numbering-reads.service';
import { NumberingRuleWritesService } from './numbering-rule-writes.service';
import { NumberingRulesController } from './numbering-rules.controller';

/** "Đánh số chứng từ" (FIN-02 UC 4.17); its writes hold the books through JournalModule. */
@Module({
  imports: [JournalModule],
  controllers: [NumberingRulesController],
  providers: [NumberingReadsService, NumberingRuleWritesService],
  exports: [NumberingRuleWritesService],
})
export class NumberingRulesModule {}
