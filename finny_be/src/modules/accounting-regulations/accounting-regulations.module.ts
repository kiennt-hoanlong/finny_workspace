import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { FilesModule } from '../files/files.module';
import { AccountingRegulationsController } from './accounting-regulations.controller';
import { RegulationReadsService } from './regulation-reads.service';
import { RegulationWritesService } from './regulation-writes.service';

/** "Quy chế hạch toán" (FIN-02 UC 4.7); accounts and policy choices read it through the reads. */
@Module({
  imports: [AuthModule, AuditLogModule, AccessControlModule, StorageModule, FilesModule],
  controllers: [AccountingRegulationsController],
  providers: [RegulationReadsService, RegulationWritesService],
  exports: [RegulationReadsService],
})
export class AccountingRegulationsModule {}
