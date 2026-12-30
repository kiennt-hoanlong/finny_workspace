import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { MisaAccountsModule } from '../misa-accounts/misa-accounts.module';
import { EntryImportCatalogueService } from './entry-import-catalogue.service';
import { EntryImportCheckService } from './entry-import-check.service';
import { EntryImportChecksController } from './entry-import-checks.controller';
import { EntryImportCreateService } from './entry-import-create.service';
import { EntryImportDownloadsService } from './entry-import-downloads.service';
import { EntryImportFileService } from './entry-import-file.service';
import { EntryImportIssuesService } from './entry-import-issues.service';
import { EntryImportMarksService } from './entry-import-marks.service';
import { EntryImportMergeService } from './entry-import-merge.service';
import { EntryImportPlanService } from './entry-import-plan.service';
import { EntryImportPostingService } from './entry-import-posting.service';
import { EntryImportReadsService } from './entry-import-reads.service';
import { EntryImportRemovalService } from './entry-import-removal.service';
import { EntryImportStateService } from './entry-import-state.service';
import { EntryImportWriterService } from './entry-import-writer.service';
import { EntryImportsController } from './entry-imports.controller';
import { JournalModule } from './journal.module';

/**
 * "Bút toán nhập bù" (FIN-13 UC 4.17). Apart from `JournalModule`, which FIN-02 imports: this one
 * asks the lookup table of the old MISA accounts, and the modules of FIN-02 come before it.
 */
@Module({
  imports: [
    AccessControlModule,
    AuditLogModule,
    AuthModule,
    JournalModule,
    MisaAccountsModule,
    StorageModule,
  ],
  // EntryImportChecksController first: its `GET template` must be tried before `GET :id`.
  controllers: [EntryImportChecksController, EntryImportsController],
  providers: [
    EntryImportFileService,
    EntryImportCatalogueService,
    EntryImportCheckService,
    EntryImportPlanService,
    EntryImportMergeService,
    EntryImportWriterService,
    EntryImportCreateService,
    EntryImportStateService,
    EntryImportReadsService,
    EntryImportIssuesService,
    EntryImportPostingService,
    EntryImportRemovalService,
    EntryImportDownloadsService,
    EntryImportMarksService,
  ],
})
export class EntryImportsModule {}
