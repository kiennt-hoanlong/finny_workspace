/**
 * FIN-13 UC 4.13 and QT-31: the nightly comparison of the balances with the ledger, and the check of
 * the checksums and the entry numbers.
 */

export const EReconciliationRunKind = {
  Nightly: 'NIGHTLY',
  /** Asked for by the locking of a period in FIN-02. */
  PeriodLock: 'PERIOD_LOCK',
  /** "Tính lại số dư từ sổ" (QT-76). */
  Recalculation: 'RECALCULATION',
} as const;

export type EReconciliationRunKind =
  (typeof EReconciliationRunKind)[keyof typeof EReconciliationRunKind];

export const EReconciliationRunStatus = {
  Running: 'RUNNING',
  Done: 'DONE',
  Failed: 'FAILED',
} as const;

export type EReconciliationRunStatus =
  (typeof EReconciliationRunStatus)[keyof typeof EReconciliationRunStatus];

export const EDiscrepancyStatus = {
  Open: 'OPEN',
  Resolved: 'RESOLVED',
} as const;

export type EDiscrepancyStatus = (typeof EDiscrepancyStatus)[keyof typeof EDiscrepancyStatus];

/** How a discrepancy came to be resolved (QT-58). */
export const EDiscrepancyResolution = {
  /** Marked by a person, with a note. */
  Manual: 'MANUAL',
  Recalculation: 'RECALCULATION',
  /** A later run no longer finds it. */
  Auto: 'AUTO',
} as const;

export type EDiscrepancyResolution =
  (typeof EDiscrepancyResolution)[keyof typeof EDiscrepancyResolution];

export const ELedgerCheckType = {
  EntryChecksum: 'ENTRY_CHECKSUM',
  PeriodChecksum: 'PERIOD_CHECKSUM',
  NumberGap: 'NUMBER_GAP',
} as const;

export type ELedgerCheckType = (typeof ELedgerCheckType)[keyof typeof ELedgerCheckType];

export const ELedgerIntegrityRunKind = {
  Nightly: 'NIGHTLY',
  /** "Kiểm tra sổ" of FIN-02. */
  Manual: 'MANUAL',
} as const;

export type ELedgerIntegrityRunKind =
  (typeof ELedgerIntegrityRunKind)[keyof typeof ELedgerIntegrityRunKind];
