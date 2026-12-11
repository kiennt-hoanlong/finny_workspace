import { Module } from '@nestjs/common';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { AuditLogService } from './audit-log.service';
import { RecordHistoryService } from './record-history.service';

@Module({
  imports: [CryptoModule],
  providers: [AuditLogService, RecordHistoryService],
  exports: [AuditLogService, RecordHistoryService],
})
export class AuditLogModule {}
