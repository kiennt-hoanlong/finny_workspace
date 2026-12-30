import { Module } from '@nestjs/common';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { ScheduledJobsModule } from '../../common/jobs/scheduled-jobs.module';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { ControlSettingValuesModule } from '../control-settings/control-setting-values.module';
import { FilesModule } from '../files/files.module';
import { JournalModule } from '../journal/journal.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProjectsModule } from '../projects/projects.module';
import { InternalCompaniesController } from './internal-companies.controller';
import { PartnerAccessService } from './partner-access.service';
import { PartnerAttachmentsController } from './partner-attachments.controller';
import { PartnerAttachmentsService } from './partner-attachments.service';
import { PartnerAuditService } from './partner-audit.service';
import { PartnerBalancesService } from './partner-balances.service';
import { PartnerBankAccountsController } from './partner-bank-accounts.controller';
import { PartnerBankAccountsService } from './partner-bank-accounts.service';
import { PartnerCodeChangeNoticesService } from './partner-code-change-notices.service';
import { PartnerCodeChangeRemindersService } from './partner-code-change-reminders.service';
import {
  PartnerCodeChangeRequestsController,
  PartnerCodeChangesController,
} from './partner-code-changes.controller';
import { PartnerCodeChangesService } from './partner-code-changes.service';
import { PartnerCompanySettingsController } from './partner-company-settings.controller';
import { PartnerCompanySettingsService } from './partner-company-settings.service';
import { PartnerControlNoticesService } from './partner-control-notices.service';
import { PartnerDetailsController } from './partner-details.controller';
import { PartnerDetailsService } from './partner-details.service';
import { PartnerDuplicateHintsService } from './partner-duplicate-hints.service';
import { PartnerDuplicateScanService } from './partner-duplicate-scan.service';
import { PartnerFileRecordsService } from './partner-file-records.service';
import { PartnerGroupsController } from './partner-groups.controller';
import { PartnerGroupsService } from './partner-groups.service';
import { PartnerHistoryService } from './partner-history.service';
import { PartnerImportRunner } from './partner-import.runner';
import {
  PartnerImportRowsController,
  PartnerImportsController,
} from './partner-imports.controller';
import { PartnerImportsService } from './partner-imports.service';
import { PartnerLinksService } from './partner-links.service';
import { PartnerMergeHistoryService } from './partner-merge-history.service';
import { PartnerMergeSuggestionsController } from './partner-merge-suggestions.controller';
import { PartnerMergeSuggestionsService } from './partner-merge-suggestions.service';
import { PartnerMisaRemindersService } from './partner-misa-reminders.service';
import { PartnerSearchService } from './partner-search.service';
import { PartnerVersionsService } from './partner-versions.service';
import { PartnersController } from './partners.controller';
import { PartnersService } from './partners.service';

/** FIN-03: the partner directory shared by both companies. */
@Module({
  imports: [
    CryptoModule,
    ScheduledJobsModule,
    StorageModule,
    FilesModule,
    AccessControlModule,
    AuditLogModule,
    JournalModule,
    NotificationsModule,
    ControlSettingValuesModule,
    ProjectsModule,
  ],
  controllers: [
    PartnersController,
    PartnerDetailsController,
    PartnerAttachmentsController,
    PartnerGroupsController,
    PartnerBankAccountsController,
    PartnerCompanySettingsController,
    PartnerMergeSuggestionsController,
    PartnerCodeChangeRequestsController,
    PartnerCodeChangesController,
    InternalCompaniesController,
    PartnerImportsController,
    PartnerImportRowsController,
  ],
  providers: [
    PartnersService,
    PartnerGroupsService,
    PartnerDetailsService,
    PartnerAttachmentsService,
    PartnerFileRecordsService,
    PartnerHistoryService,
    PartnerMergeHistoryService,
    PartnerBalancesService,
    PartnerBankAccountsService,
    PartnerCompanySettingsService,
    PartnerMergeSuggestionsService,
    PartnerCodeChangesService,
    PartnerCodeChangeNoticesService,
    PartnerCodeChangeRemindersService,
    PartnerControlNoticesService,
    PartnerMisaRemindersService,
    PartnerLinksService,
    PartnerAuditService,
    PartnerImportsService,
    PartnerImportRunner,
    PartnerDuplicateHintsService,
    PartnerDuplicateScanService,
    PartnerAccessService,
    PartnerSearchService,
    PartnerVersionsService,
  ],
})
export class PartnersModule {}
