import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { RecordHistoryModule } from '../audit-log/record-history.module';
import { AuthModule } from '../auth/auth.module';
import { FilesModule } from '../files/files.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UsersModule } from '../users/users.module';
import { CompaniesController } from './companies.controller';
import { CompanyCreationService } from './company-creation.service';
import { CompanyDirectoryService } from './company-directory.service';
import { CompanyEditsService } from './company-edits.service';
import { CompanyEvidenceFilesService } from './company-evidence-files.service';
import { CompanyEvidenceUploadsService } from './company-evidence-uploads.service';
import { CompanyStatusService } from './company-status.service';

/** "Pháp nhân" (FIN-01 UC 4.6). */
@Module({
  imports: [
    RecordHistoryModule,
    UsersModule,
    AuthModule,
    SessionsModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    StorageModule,
    FilesModule,
  ],
  controllers: [CompaniesController],
  providers: [
    CompanyDirectoryService,
    CompanyCreationService,
    CompanyEditsService,
    CompanyStatusService,
    CompanyEvidenceFilesService,
    CompanyEvidenceUploadsService,
  ],
})
export class CompaniesModule {}
