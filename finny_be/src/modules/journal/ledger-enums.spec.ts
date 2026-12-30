import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EJournalRevisionKind,
  ELedgerCheckType,
  ELedgerIntegrityRunKind,
  EMisaChoiceStatus,
  EMisaExportSheet,
  EMisaTransferMode,
  EPayrollImportMarkCode,
  EPayrollImportStatus,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  EStoredFilePurpose,
} from '@finny/shared';
import { $Enums } from '@prisma/client';

type TValues = Readonly<Record<string, string>>;

/**
 * Every enum the FIN-13 tables use, next to the object of @finny/shared the API and the frontend
 * read. A value added on one side only would be refused by the database or unknown to the screens.
 */
const ENUMS: readonly (readonly [name: string, database: TValues, shared: TValues])[] = [
  ['JournalEntryStatus', $Enums.JournalEntryStatus, EJournalEntryStatus],
  ['JournalEntryKind', $Enums.JournalEntryKind, EJournalEntryKind],
  ['JournalEntryOrigin', $Enums.JournalEntryOrigin, EJournalEntryOrigin],
  ['JournalEntryInputMode', $Enums.JournalEntryInputMode, EJournalEntryInputMode],
  ['JournalEntryCopyKind', $Enums.JournalEntryCopyKind, EJournalEntryCopyKind],
  ['DocumentNumberSource', $Enums.DocumentNumberSource, EDocumentNumberSource],
  ['ExchangeRateType', $Enums.ExchangeRateType, EExchangeRateType],
  ['JournalAttachmentPurpose', $Enums.JournalAttachmentPurpose, EJournalAttachmentPurpose],
  ['JournalRevisionKind', $Enums.JournalRevisionKind, EJournalRevisionKind],
  // FIN-02 owns the name `CashFlowDirection` in the database, with other values.
  ['CashFlowLineDirection', $Enums.CashFlowLineDirection, ECashFlowDirection],
  ['CashFlowClassification', $Enums.CashFlowClassification, ECashFlowClassification],
  ['CashFlowIndicatorSource', $Enums.CashFlowIndicatorSource, ECashFlowIndicatorSource],
  ['ReconciliationRunKind', $Enums.ReconciliationRunKind, EReconciliationRunKind],
  ['ReconciliationRunStatus', $Enums.ReconciliationRunStatus, EReconciliationRunStatus],
  ['DiscrepancyStatus', $Enums.DiscrepancyStatus, EDiscrepancyStatus],
  ['DiscrepancyResolution', $Enums.DiscrepancyResolution, EDiscrepancyResolution],
  ['LedgerCheckType', $Enums.LedgerCheckType, ELedgerCheckType],
  ['LedgerIntegrityRunKind', $Enums.LedgerIntegrityRunKind, ELedgerIntegrityRunKind],
  ['PayrollImportStatus', $Enums.PayrollImportStatus, EPayrollImportStatus],
  ['PayrollImportMarkCode', $Enums.PayrollImportMarkCode, EPayrollImportMarkCode],
  ['MisaExportSheet', $Enums.MisaExportSheet, EMisaExportSheet],
  // FIN-02 owns these two, of `misa_mapping_rules`: no export to MISA reads it any more.
  ['MisaTransferMode', $Enums.MisaTransferMode, EMisaTransferMode],
  ['MisaChoiceStatus', $Enums.MisaChoiceStatus, EMisaChoiceStatus],
  ['StoredFilePurpose', $Enums.StoredFilePurpose, EStoredFilePurpose],
];

describe('the enums of the FIN-13 tables', () => {
  it.each(ENUMS)('%s holds the values of @finny/shared', (_name, database, shared) => {
    expect(Object.values(database).sort()).toEqual(Object.values(shared).sort());
  });
});
