import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { FileUploadsService } from './file-uploads.service';

/** The upload routes of the modules that take files; each module declares its own route. */
@Module({
  imports: [StorageModule, AccessControlModule, AuditLogModule],
  providers: [FileUploadsService],
  exports: [FileUploadsService],
})
export class FilesModule {}
