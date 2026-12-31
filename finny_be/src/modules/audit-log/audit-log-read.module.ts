import { Module } from '@nestjs/common';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogReadController } from './audit-log-read.controller';
import { AuditLogReadService } from './audit-log-read.service';
import { AuditRecordHistoryController } from './audit-record-history.controller';
import { AuditRecordHistoryService } from './audit-record-history.service';
import { RecordHistoryModule } from './record-history.module';

/**
 * The screen "Nhật ký truy cập" (FIN-21 UC-02). Apart from `AuditLogModule`, which the access
 * control module needs to write its lines: this one needs the access control module to read cells.
 */
@Module({
  imports: [AccessControlModule, CryptoModule, RecordHistoryModule],
  controllers: [AuditLogReadController, AuditRecordHistoryController],
  providers: [AuditLogReadService, AuditRecordHistoryService],
})
export class AuditLogReadModule {}
