import { Module } from '@nestjs/common';
import { PermissionSyncService } from './permission-sync.service';
import { PermissionsService } from './permissions.service';

@Module({
  providers: [PermissionSyncService, PermissionsService],
  exports: [PermissionsService],
})
export class AccessControlModule {}
