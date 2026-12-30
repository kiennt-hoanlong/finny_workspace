import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { CashFlowMappingLookupModule } from '../cash-flow-mappings/cash-flow-mapping-lookup.module';
import { FilesModule } from '../files/files.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ReportLineLookupModule } from '../report-lines/report-line-lookup.module';
import { JobFailureModule } from '../scheduler/job-failure.module';
import { AccountLedgerService } from './account-ledger.service';
import { AccountingLookupsController } from './accounting-lookups.controller';
import { AccountingLookupsService } from './accounting-lookups.service';
import { AccountingOverviewController } from './accounting-overview.controller';
import { AccountingOverviewService } from './accounting-overview.service';
import { BalanceComparisonService } from './balance-comparison.service';
import { BalanceDiscrepancyLinesService } from './balance-discrepancy-lines.service';
import { BalanceDiscrepancyResolveService } from './balance-discrepancy-resolve.service';
import { BalanceRecalculationService } from './balance-recalculation.service';
import { BalanceReconciliationReadService } from './balance-reconciliation-read.service';
import { BalanceReconciliationController } from './balance-reconciliation.controller';
import { BalanceReconciliationService } from './balance-reconciliation.service';
import { BookPrintService } from './book-print.service';
import { CashFlowLineChangesService } from './cash-flow-line-changes.service';
import { CashFlowLineReadService } from './cash-flow-line-read.service';
import { CashFlowLineWriteService } from './cash-flow-line-write.service';
import { CashFlowLinesController } from './cash-flow-lines.controller';
import { CashFlowMirrorService } from './cash-flow-mirror.service';
import { CatalogueUsageService } from './catalogue-usage.service';
import { DocumentSequenceLockService } from './document-sequence-lock.service';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { EntryImportGapsService } from './entry-import-gaps.service';
import { EntryImportLinesService } from './entry-import-lines.service';
import { EntryImportPayrollService } from './entry-import-payroll.service';
import { EntryImportStateService } from './entry-import-state.service';
import { GeneralJournalController } from './general-journal.controller';
import { GeneralJournalService } from './general-journal.service';
import { JournalAccessService } from './journal-access.service';
import { JournalAmendCheckService } from './journal-amend-check.service';
import { JournalAmendController } from './journal-amend.controller';
import { JournalAmendService } from './journal-amend.service';
import { JournalAttachmentUploadService } from './journal-attachment-upload.service';
import { JournalAttachmentsService } from './journal-attachments.service';
import { JournalBatchCancelService } from './journal-batch-cancel.service';
import { JournalBatchCheckService } from './journal-batch-check.service';
import { JournalBatchFactsService } from './journal-batch-facts.service';
import { JournalBatchNumberingService } from './journal-batch-numbering.service';
import { JournalBatchPostingService } from './journal-batch-posting.service';
import { JournalBookRateService } from './journal-book-rate.service';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { JournalCorrectionRepeatService } from './journal-correction-repeat.service';
import { JournalDraftDeletionService } from './journal-draft-deletion.service';
import { JournalDraftRepeatService } from './journal-draft-repeat.service';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { JournalDraftWriterService } from './journal-draft-writer.service';
import { JournalDraftService } from './journal-draft.service';
import { JournalEntriesController } from './journal-entries.controller';
import { JournalEntryChangesService } from './journal-entry-changes.service';
import { JournalEntryCheckService } from './journal-entry-check.service';
import { JournalEntryCopyService } from './journal-entry-copy.service';
import { JournalEntryListService } from './journal-entry-list.service';
import { JournalEntryPreviewService } from './journal-entry-preview.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { JournalEntryReadsController } from './journal-entry-reads.controller';
import { JournalHistoryService } from './journal-history.service';
import { JournalNumberingService } from './journal-numbering.service';
import { JournalPostingService } from './journal-posting.service';
import { JournalRestatementService } from './journal-restatement.service';
import { JournalReversalNoticeService } from './journal-reversal-notice.service';
import { JournalReversalService } from './journal-reversal.service';
import { JournalRevisionsService } from './journal-revisions.service';
import { LedgerBalanceTablesService } from './ledger-balance-tables.service';
import { LedgerBalanceService } from './ledger-balance.service';
import { LedgerBooksController } from './ledger-books.controller';
import { LedgerCatalogService } from './ledger-catalog.service';
import { LedgerCheckNoticesService } from './ledger-check-notices.service';
import { LedgerCheckRunsService } from './ledger-check-runs.service';
import { LedgerExportService } from './ledger-export.service';
import { LedgerIncidentsService } from './ledger-incidents.service';
import { LedgerIntegrityCheckService } from './ledger-integrity-check.service';
import { LedgerIntegrityController } from './ledger-integrity.controller';
import { LedgerLinesService } from './ledger-lines.service';
import { LedgerNightlyCheckService } from './ledger-nightly-check.service';
import { LedgerScopeService } from './ledger-scope.service';
import { LedgerWriteService } from './ledger-write.service';
import { MisaClosingService } from './misa-closing.service';
import { MisaClosingsController } from './misa-closings.controller';
import { MisaExportReaderService } from './misa-export-reader.service';
import { MisaExportWriterService } from './misa-export-writer.service';
import { MisaExportsController } from './misa-exports.controller';
import { MisaExportsService } from './misa-exports.service';
import { MisaVersionChangesService } from './misa-version-changes.service';
import { MisaVersionEditService } from './misa-version-edit.service';
import { MisaVersionFilesService } from './misa-version-files.service';
import { MisaVersionReadService } from './misa-version-read.service';
import { MisaVersionWriteService } from './misa-version-write.service';
import { MisaVersionController } from './misa-version.controller';
import { PartnerEntriesService } from './partner-entries.service';
import { PartnerMergeScopeService } from './partner-merge-scope.service';
import { PartnerTermsService } from './partner-terms.service';
import { PayrollImportAccountsService } from './payroll-import-accounts.service';
import { PayrollImportCheckService } from './payroll-import-check.service';
import { PayrollImportCreateService } from './payroll-import-create.service';
import { PayrollImportDownloadsService } from './payroll-import-downloads.service';
import { PayrollImportFileService } from './payroll-import-file.service';
import { PayrollImportMarkDismissalService } from './payroll-import-mark-dismissal.service';
import { PayrollImportMarksService } from './payroll-import-marks.service';
import { PayrollImportPaidService } from './payroll-import-paid.service';
import { PayrollImportPostingService } from './payroll-import-posting.service';
import { PayrollImportReadsService } from './payroll-import-reads.service';
import { PayrollImportRemovalService } from './payroll-import-removal.service';
import { PayrollImportSaveService } from './payroll-import-save.service';
import { PayrollImportStateService } from './payroll-import-state.service';
import { PayrollImportsController } from './payroll-imports.controller';
import { PeriodLockService } from './period-lock.service';
import { PostingSuggestionStatsService } from './posting-suggestion-stats.service';
import { PostingSuggestionsService } from './posting-suggestions.service';

/** FIN-13: journal entries and the general ledger. */
@Module({
  imports: [
    AccessControlModule,
    AuditLogModule,
    CashFlowMappingLookupModule,
    FilesModule,
    JobFailureModule,
    NotificationsModule,
    ReportLineLookupModule,
    StorageModule,
  ],
  // JournalEntryReadsController before JournalEntriesController: its paths of one segment
  // (`posting-suggestions`, `book-rate`) must be tried before `GET /journal-entries/:id`.
  controllers: [
    AccountingOverviewController,
    AccountingLookupsController,
    JournalAmendController,
    GeneralJournalController,
    JournalEntryReadsController,
    JournalEntriesController,
    CashFlowLinesController,
    BalanceReconciliationController,
    LedgerIntegrityController,
    LedgerBooksController,
    MisaExportsController,
    MisaVersionController,
    MisaClosingsController,
    PayrollImportsController,
  ],
  providers: [
    EmployeePostingNameService,
    LedgerWriteService,
    LedgerCatalogService,
    LedgerBalanceService,
    JournalNumberingService,
    AccountingOverviewService,
    AccountingLookupsService,
    JournalAccessService,
    JournalCashFlowService,
    JournalRestatementService,
    JournalEntryCheckService,
    EntryImportGapsService,
    EntryImportLinesService,
    EntryImportPayrollService,
    EntryImportStateService,
    JournalEntryReadService,
    JournalDraftWriterService,
    JournalDraftSaveService,
    JournalDraftRepeatService,
    JournalDraftDeletionService,
    JournalDraftService,
    JournalPostingService,
    JournalBatchFactsService,
    JournalBatchNumberingService,
    JournalBatchCheckService,
    JournalBatchPostingService,
    JournalBatchCancelService,
    JournalEntryChangesService,
    JournalAmendCheckService,
    JournalRevisionsService,
    JournalAttachmentsService,
    JournalCorrectionRepeatService,
    JournalAmendService,
    JournalReversalNoticeService,
    JournalReversalService,
    JournalEntryPreviewService,
    PartnerEntriesService,
    PostingSuggestionStatsService,
    PostingSuggestionsService,
    JournalBookRateService,
    PartnerTermsService,
    JournalAttachmentUploadService,
    JournalEntryCopyService,
    JournalEntryListService,
    JournalHistoryService,
    GeneralJournalService,
    BookPrintService,
    CashFlowMirrorService,
    CashFlowLineChangesService,
    CashFlowLineReadService,
    CashFlowLineWriteService,
    BalanceComparisonService,
    BalanceDiscrepancyLinesService,
    BalanceDiscrepancyResolveService,
    BalanceRecalculationService,
    BalanceReconciliationReadService,
    BalanceReconciliationService,
    LedgerCheckNoticesService,
    LedgerCheckRunsService,
    LedgerIncidentsService,
    LedgerIntegrityCheckService,
    LedgerNightlyCheckService,
    LedgerScopeService,
    LedgerLinesService,
    PartnerMergeScopeService,
    AccountLedgerService,
    LedgerBalanceTablesService,
    LedgerExportService,
    MisaExportReaderService,
    MisaExportWriterService,
    MisaExportsService,
    MisaVersionReadService,
    MisaVersionChangesService,
    MisaVersionEditService,
    MisaVersionWriteService,
    MisaVersionFilesService,
    MisaClosingService,
    PayrollImportStateService,
    PayrollImportMarksService,
    PayrollImportReadsService,
    PayrollImportFileService,
    PayrollImportDownloadsService,
    PayrollImportAccountsService,
    PayrollImportPaidService,
    PayrollImportCheckService,
    PayrollImportSaveService,
    PayrollImportCreateService,
    PayrollImportMarkDismissalService,
    PayrollImportPostingService,
    PayrollImportRemovalService,
    CatalogueUsageService,
    DocumentSequenceLockService,
    PeriodLockService,
  ],
  exports: [
    LedgerWriteService,
    LedgerCatalogService,
    LedgerBalanceService,
    JournalNumberingService,
    JournalCashFlowService,
    JournalDraftSaveService,
    JournalBatchPostingService,
    JournalBatchCancelService,
    JournalDraftDeletionService,
    EntryImportGapsService,
    EntryImportLinesService,
    EntryImportPayrollService,
    EntryImportStateService,
    LedgerNightlyCheckService,
    PartnerEntriesService,
    PartnerMergeScopeService,
    CatalogueUsageService,
    DocumentSequenceLockService,
    PeriodLockService,
    JournalAccessService,
  ],
})
export class JournalModule {}
