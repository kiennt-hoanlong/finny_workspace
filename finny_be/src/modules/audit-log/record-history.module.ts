import { Module } from '@nestjs/common';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { RecordHistoryService } from './record-history.service';

/**
 * "Lịch sử thay đổi" of a record (FIN-21 UC-03). Apart from `AuditLogModule`, which the access
 * control module needs to write its lines: a history reads cells to decide whose values show.
 */
@Module({
  imports: [AccessControlModule, CryptoModule],
  providers: [RecordHistoryService],
  exports: [RecordHistoryService],
})
export class RecordHistoryModule {}
