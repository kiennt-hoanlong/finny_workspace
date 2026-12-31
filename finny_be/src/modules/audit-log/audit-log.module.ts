import { Module } from '@nestjs/common';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { AuditLogService } from './audit-log.service';

@Module({
  imports: [CryptoModule],
  providers: [AuditLogService],
  exports: [AuditLogService],
})
export class AuditLogModule {}
