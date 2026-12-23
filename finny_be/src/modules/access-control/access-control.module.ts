import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { PermissionSyncService } from './permission-sync.service';
import { PermissionsService } from './permissions.service';
import { StaleRecordService } from './stale-record.service';

@Module({
  imports: [AuditLogModule],
  providers: [PermissionSyncService, PermissionsService, StaleRecordService],
  exports: [PermissionsService, StaleRecordService],
})
export class AccessControlModule {}
