import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AccountChainsModule } from '../accounts/account-chains.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { ReportLineAccountWritesService } from './report-line-account-writes.service';
import { ReportLineReadsService } from './report-line-reads.service';
import { ReportLinesController } from './report-lines.controller';

/** "Chỉ tiêu báo cáo" (FIN-02 UC 4.5). */
@Module({
  imports: [AuthModule, AuditLogModule, AccessControlModule, AccountChainsModule],
  controllers: [ReportLinesController],
  providers: [ReportLineReadsService, ReportLineAccountWritesService],
})
export class ReportLinesModule {}
