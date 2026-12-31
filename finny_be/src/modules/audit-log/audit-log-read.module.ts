import { Module } from '@nestjs/common';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditExportLimits } from './audit-export-limits';
import { AuditExportRunnerService } from './audit-export-runner.service';
import { AuditExportController } from './audit-export.controller';
import { AuditExportsService } from './audit-exports.service';
import { AuditLogReadController } from './audit-log-read.controller';
import { AuditLogReadService } from './audit-log-read.service';
import { AuditLogModule } from './audit-log.module';

/**
 * The screen "Nhật ký truy cập" (FIN-21 UC-02). Apart from `AuditLogModule`, which the access
 * control module needs to write its lines: this one needs the access control module to read cells.
 * Its export (UC-04) is here too: it reads the same lines under the same filters.
 */
@Module({
  imports: [AccessControlModule, AuditLogModule, CryptoModule, StorageModule],
  // The export first: `export/count` and `exports/:id` are not the number of a line.
  controllers: [AuditExportController, AuditLogReadController],
  providers: [
    AuditLogReadService,
    AuditExportsService,
    AuditExportRunnerService,
    AuditExportLimits,
  ],
  exports: [AuditExportLimits, AuditExportRunnerService],
})
export class AuditLogReadModule {}
