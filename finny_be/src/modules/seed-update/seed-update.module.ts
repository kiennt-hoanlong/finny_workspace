import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { SeedUpdateService } from './seed-update.service';

@Module({
  imports: [AuditLogModule],
  providers: [SeedUpdateService],
  exports: [SeedUpdateService],
})
export class SeedUpdateModule {}
