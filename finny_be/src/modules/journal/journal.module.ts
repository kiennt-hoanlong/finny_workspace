import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccountingLookupsController } from './accounting-lookups.controller';
import { AccountingLookupsService } from './accounting-lookups.service';
import { AccountingOverviewController } from './accounting-overview.controller';
import { AccountingOverviewService } from './accounting-overview.service';
import { JournalAccessService } from './journal-access.service';
import { JournalAmendCashFlowService } from './journal-amend-cash-flow.service';
import { JournalAmendCheckService } from './journal-amend-check.service';
import { JournalAmendController } from './journal-amend.controller';
import { JournalAmendService } from './journal-amend.service';
import { JournalAttachmentsService } from './journal-attachments.service';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { JournalDraftWriterService } from './journal-draft-writer.service';
import { JournalDraftService } from './journal-draft.service';
import { JournalEntriesController } from './journal-entries.controller';
import { JournalEntryCheckService } from './journal-entry-check.service';
import { JournalEntryPreviewService } from './journal-entry-preview.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { JournalNumberingService } from './journal-numbering.service';
import { JournalPostingService } from './journal-posting.service';
import { JournalReversalService } from './journal-reversal.service';
import { JournalRevisionsService } from './journal-revisions.service';
import { LedgerBalanceService } from './ledger-balance.service';
import { LedgerCatalogService } from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';

/** FIN-13: journal entries and the general ledger. */
@Module({
  imports: [AccessControlModule, AuditLogModule, NotificationsModule, StorageModule],
  controllers: [
    AccountingOverviewController,
    AccountingLookupsController,
    JournalAmendController,
    JournalEntriesController,
  ],
  providers: [
    LedgerWriteService,
    LedgerCatalogService,
    LedgerBalanceService,
    JournalNumberingService,
    AccountingOverviewService,
    AccountingLookupsService,
    JournalAccessService,
    JournalCashFlowService,
    JournalEntryCheckService,
    JournalEntryReadService,
    JournalDraftWriterService,
    JournalDraftSaveService,
    JournalDraftService,
    JournalPostingService,
    JournalAmendCheckService,
    JournalAmendCashFlowService,
    JournalRevisionsService,
    JournalAttachmentsService,
    JournalAmendService,
    JournalReversalService,
    JournalEntryPreviewService,
  ],
  exports: [
    LedgerWriteService,
    LedgerCatalogService,
    LedgerBalanceService,
    JournalNumberingService,
  ],
})
export class JournalModule {}
